/**
 * Database layer — MongoDB Atlas (Mongoose, M0 Free Tier).
 *
 * Strictly stateless in production: all users and saved scenarios live in MongoDB Atlas.
 * An opt-in local mock mode (`USE_LOCAL_MOCK_DB=true` when `MONGODB_URI` is unset)
 * is provided ONLY for quick offline UI testing — never use it in production.
 */

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { WORKLOAD_TEMPLATES } from '../config/systemParams.js';
import { calculateEstimate } from '../services/calculator.js';

let mockMode = false;

// In-memory store used strictly when USE_LOCAL_MOCK_DB=true in local dev.
const mockUsers = [];
const mockScenarios = [];

// ---------- Mongoose Schemas & Models ----------

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password_hash: { type: String, required: true },
    role: { type: String, enum: ['user', 'evaluator'], default: 'user' },
    created_at: { type: Date, default: Date.now },
  },
  { versionKey: false, collection: 'users' }
);

const scenarioSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    user_id: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    workload: { type: mongoose.Schema.Types.Mixed, required: true },
    estimate: { type: mongoose.Schema.Types.Mixed, required: true },
    is_public: { type: Boolean, default: true },
    created_at: { type: Date, default: Date.now },
  },
  { versionKey: false, collection: 'scenarios' }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);
const Scenario = mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema);

/** Strip MongoDB internal `_id` and normalize `created_at` to ISO string. */
function serializeDoc(doc) {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  if (rest.created_at instanceof Date) {
    rest.created_at = rest.created_at.toISOString();
  }
  return rest;
}

function serializeSafeUser(doc) {
  if (!doc) return null;
  const clean = serializeDoc(doc);
  delete clean.password_hash;
  return clean;
}

export function isMockDb() {
  return mockMode;
}

export async function initDatabase() {
  const connectionString = process.env.MONGODB_URI?.trim();
  const useMock = process.env.USE_LOCAL_MOCK_DB === 'true' && !connectionString;

  if (!connectionString && !useMock) {
    throw new Error(
      'MONGODB_URI is missing. Set a MongoDB Atlas connection string in .env, or set USE_LOCAL_MOCK_DB=true for local offline testing only.'
    );
  }

  if (useMock) {
    mockMode = true;
    console.warn(
      '⚠️  Running with USE_LOCAL_MOCK_DB=true (in-memory dev only). Do NOT use this mode in production!'
    );
    await seedEvaluatorAndSamplesMock();
    return;
  }

  const dbName = process.env.MONGODB_DB_NAME?.trim() || undefined;
  await mongoose.connect(connectionString, {
    ...(dbName ? { dbName } : {}),
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  });

  await seedEvaluatorAndSamplesMongo();
}

async function seedEvaluatorAndSamplesMongo() {
  const email = (process.env.EVALUATOR_EMAIL || 'evaluator@abes.ac.in').toLowerCase().trim();
  const password = process.env.EVALUATOR_PASSWORD || 'CloudWise@2026';
  const name = process.env.EVALUATOR_NAME || 'ABES Evaluator';

  let evaluator = await User.findOne({ email }).lean();
  let evaluatorId;

  if (!evaluator) {
    evaluatorId = crypto.randomUUID();
    const hash = await bcrypt.hash(password, 10);
    await User.create({
      id: evaluatorId,
      name,
      email,
      password_hash: hash,
      role: 'evaluator',
    });
  } else {
    evaluatorId = evaluator.id;
  }

  // Seed 2 starter scenarios for the evaluator so Compare & Saved views work immediately.
  const scenarioCount = await Scenario.countDocuments({ user_id: evaluatorId });

  if (scenarioCount === 0) {
    const starterDocs = WORKLOAD_TEMPLATES.slice(0, 2).map((template) => {
      const estimate = calculateEstimate(template);
      return {
        id: crypto.randomUUID().slice(0, 12),
        user_id: evaluatorId,
        name: template.name,
        notes: template.description,
        workload: estimate.workload,
        estimate,
        is_public: true,
      };
    });
    await Scenario.insertMany(starterDocs);
  }
}

async function seedEvaluatorAndSamplesMock() {
  const email = (process.env.EVALUATOR_EMAIL || 'evaluator@abes.ac.in').toLowerCase().trim();
  const password = process.env.EVALUATOR_PASSWORD || 'CloudWise@2026';
  const name = process.env.EVALUATOR_NAME || 'ABES Evaluator';

  const evaluatorId = 'eval-demo-001';
  const hash = await bcrypt.hash(password, 10);
  mockUsers.push({
    id: evaluatorId,
    name,
    email,
    password_hash: hash,
    role: 'evaluator',
    created_at: new Date().toISOString(),
  });

  for (const template of WORKLOAD_TEMPLATES.slice(0, 2)) {
    const estimate = calculateEstimate(template);
    mockScenarios.push({
      id: template.id,
      user_id: evaluatorId,
      name: template.name,
      notes: template.description,
      workload: estimate.workload,
      estimate,
      is_public: true,
      created_at: new Date().toISOString(),
    });
  }
}

// ---------- User queries ----------

export async function findUserByEmail(email) {
  const normalized = email.toLowerCase().trim();
  if (mockMode) {
    return mockUsers.find((u) => u.email === normalized) || null;
  }
  const doc = await User.findOne({ email: normalized }).lean();
  return serializeDoc(doc);
}

export async function findUserById(id) {
  if (mockMode) {
    const u = mockUsers.find((item) => item.id === id);
    if (!u) return null;
    const { password_hash, ...safe } = u;
    return safe;
  }
  const doc = await User.findOne({ id }).select('-password_hash').lean();
  return serializeSafeUser(doc);
}

export async function createUser({ name, email, passwordHash }) {
  const id = crypto.randomUUID();
  const normalized = email.toLowerCase().trim();
  if (mockMode) {
    const user = {
      id,
      name,
      email: normalized,
      password_hash: passwordHash,
      role: 'user',
      created_at: new Date().toISOString(),
    };
    mockUsers.push(user);
    const { password_hash, ...safe } = user;
    return safe;
  }
  const created = await User.create({
    id,
    name,
    email: normalized,
    password_hash: passwordHash,
    role: 'user',
  });
  return serializeSafeUser(created.toObject());
}

// ---------- Scenario queries ----------

export async function listScenariosByUser(userId) {
  if (mockMode) {
    return mockScenarios
      .filter((s) => s.user_id === userId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }
  const docs = await Scenario.find({ user_id: userId }).sort({ created_at: -1 }).lean();
  return docs.map(serializeDoc);
}

export async function findScenarioById(id) {
  if (mockMode) {
    const s = mockScenarios.find((item) => item.id === id);
    if (!s) return null;
    const owner = mockUsers.find((u) => u.id === s.user_id);
    return { ...s, owner_name: owner?.name || 'CloudWise User' };
  }
  const doc = await Scenario.findOne({ id }).lean();
  if (!doc) return null;
  const owner = await User.findOne({ id: doc.user_id }).select('name').lean();
  return {
    ...serializeDoc(doc),
    owner_name: owner?.name || 'CloudWise User',
  };
}

export async function createScenario({ userId, name, notes, workload, estimate }) {
  // Short, clean shareable ID for URLs like /scenario/a1b2c3d4e5f6
  const id = crypto.randomBytes(6).toString('hex');
  if (mockMode) {
    const row = {
      id,
      user_id: userId,
      name,
      notes,
      workload,
      estimate,
      is_public: true,
      created_at: new Date().toISOString(),
    };
    mockScenarios.push(row);
    return row;
  }
  const created = await Scenario.create({
    id,
    user_id: userId,
    name,
    notes,
    workload,
    estimate,
    is_public: true,
  });
  return serializeDoc(created.toObject());
}

export async function deleteScenarioById(id, userId) {
  if (mockMode) {
    const idx = mockScenarios.findIndex((s) => s.id === id && s.user_id === userId);
    if (idx === -1) return false;
    mockScenarios.splice(idx, 1);
    return true;
  }
  const result = await Scenario.deleteOne({ id, user_id: userId });
  return result.deletedCount > 0;
}

export async function pingDatabase() {
  if (mockMode) return { ok: true, mode: 'local-mock' };
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    throw new Error('MongoDB connection is not ready.');
  }
  await mongoose.connection.db.admin().ping();
  return { ok: true, mode: 'mongodb' };
}
