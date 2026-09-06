"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/app.ts
var app_exports = {};
__export(app_exports, {
  createApp: () => createApp,
  default: () => app_default
});
module.exports = __toCommonJS(app_exports);
var import_node_crypto6 = require("node:crypto");
var import_compression = __toESM(require("compression"), 1);
var import_cookie_parser = __toESM(require("cookie-parser"), 1);
var import_cors = __toESM(require("cors"), 1);
var import_express10 = __toESM(require("express"), 1);
var import_helmet = __toESM(require("helmet"), 1);
var import_pino_http = require("pino-http");

// src/config/env.ts
var import_node_path = require("node:path");
var import_dotenv = __toESM(require("dotenv"), 1);
var import_zod = require("zod");
import_dotenv.default.config({
  path: [(0, import_node_path.resolve)(process.cwd(), ".env"), (0, import_node_path.resolve)(process.cwd(), "../../.env")],
  quiet: true
});
var booleanFromString = import_zod.z.enum(["true", "false"]).transform((value) => value === "true");
var optionalNonEmptyString = import_zod.z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? void 0 : value,
  import_zod.z.string().trim().min(1).optional()
);
var environmentSchema = import_zod.z.object({
  NODE_ENV: import_zod.z.enum(["development", "test", "production"]).default("development"),
  API_PORT: import_zod.z.coerce.number().int().positive().max(65535).default(4e3),
  APP_URL: import_zod.z.string().url().default("http://localhost:3000"),
  API_URL: import_zod.z.string().url().default("http://localhost:4000"),
  MONGODB_URI: import_zod.z.string().min(1, "MONGODB_URI is required"),
  REDIS_URL: import_zod.z.string().min(1, "REDIS_URL is required"),
  JWT_ACCESS_SECRET: import_zod.z.string().min(32, "JWT_ACCESS_SECRET must contain at least 32 characters"),
  JWT_REFRESH_SECRET: import_zod.z.string().min(32, "JWT_REFRESH_SECRET must contain at least 32 characters"),
  JWT_ACCESS_TTL: import_zod.z.string().default("15m"),
  JWT_REFRESH_TTL_DAYS: import_zod.z.coerce.number().int().positive().default(30),
  BUSINESS_DATA_PROVIDER: import_zod.z.enum(["osm", "google"]).default("osm"),
  NOMINATIM_BASE_URL: import_zod.z.string().url().default("https://nominatim.openstreetmap.org"),
  OVERPASS_API_URL: import_zod.z.string().url().default("https://overpass.openstreetmap.fr/api/interpreter"),
  OVERPASS_API_URLS: import_zod.z.string().default(
    "https://overpass.openstreetmap.fr/api/interpreter,https://overpass-api.de/api/interpreter,https://lz4.overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter"
  ),
  OSM_USER_AGENT: import_zod.z.string().trim().min(10).default("LeadSphere/1.0 preetiranjanoditech@gmail.com"),
  OSM_TILE_URL: import_zod.z.string().url().default("https://tile.openstreetmap.org/{z}/{x}/{y}.png"),
  NOMINATIM_MIN_REQUEST_INTERVAL_MS: import_zod.z.coerce.number().int().min(1e3).default(1100),
  OVERPASS_TIMEOUT_MS: import_zod.z.coerce.number().int().min(3e3).max(12e4).default(12e3),
  OVERPASS_MAX_RETRIES: import_zod.z.coerce.number().int().min(0).max(5).default(3),
  OSM_SEARCH_CACHE_TTL_SECONDS: import_zod.z.coerce.number().int().min(60).default(86400),
  GOOGLE_MAPS_SERVER_API_KEY: optionalNonEmptyString,
  GOOGLE_OAUTH_CLIENT_ID: optionalNonEmptyString,
  GOOGLE_OAUTH_CLIENT_SECRET: optionalNonEmptyString,
  GOOGLE_OAUTH_REDIRECT_URI: import_zod.z.string().url().default("http://localhost:4000/api/v1/auth/google/callback"),
  CORS_ALLOWED_ORIGINS: import_zod.z.string().default("http://localhost:3000"),
  COOKIE_SECURE: booleanFromString.default("false"),
  COOKIE_SAME_SITE: import_zod.z.enum(["strict", "lax", "none"]).default("lax"),
  COOKIE_DOMAIN: optionalNonEmptyString,
  LOGIN_RATE_LIMIT_PER_MINUTE: import_zod.z.coerce.number().int().positive().max(100).default(5),
  REGISTER_RATE_LIMIT_PER_MINUTE: import_zod.z.coerce.number().int().positive().max(100).default(5),
  EXPORT_RATE_LIMIT_PER_MINUTE: import_zod.z.coerce.number().int().positive().max(100).default(10),
  SEARCH_CELL_RADIUS_METERS: import_zod.z.coerce.number().int().min(100).max(5e3).default(800),
  MAX_SEARCH_CELLS_PER_SEARCH: import_zod.z.coerce.number().int().min(1).max(100).default(30),
  GOOGLE_REQUEST_CONCURRENCY: import_zod.z.coerce.number().int().min(1).max(20).default(3),
  GOOGLE_MAX_RETRIES: import_zod.z.coerce.number().int().min(0).max(5).default(3),
  MAX_ENRICHMENT_PER_SEARCH: import_zod.z.coerce.number().int().min(1).max(500).default(100),
  LEAD_SCORE_HAS_PHONE: import_zod.z.coerce.number().int().min(0).max(100).default(20),
  LEAD_SCORE_HAS_EMAIL: import_zod.z.coerce.number().int().min(0).max(100).default(10),
  LEAD_SCORE_NO_WEBSITE: import_zod.z.coerce.number().int().min(0).max(100).default(25),
  LEAD_SCORE_HAS_ADDRESS: import_zod.z.coerce.number().int().min(0).max(100).default(10),
  LEAD_SCORE_WITHIN_2KM: import_zod.z.coerce.number().int().min(0).max(100).default(10),
  LEAD_SCORE_HAS_OPENING_HOURS: import_zod.z.coerce.number().int().min(0).max(100).default(5),
  LEAD_SCORE_NAMED_BUSINESS: import_zod.z.coerce.number().int().min(0).max(100).default(10),
  LEAD_SCORE_HAS_CONTACT: import_zod.z.coerce.number().int().min(0).max(100).default(10),
  FREE_SEARCHES_PER_MONTH: import_zod.z.coerce.number().int().min(0).default(10),
  PROVIDER_DATA_TTL_HOURS: import_zod.z.coerce.number().int().positive().default(24),
  EXPORT_FILE_TTL_HOURS: import_zod.z.coerce.number().int().positive().default(24),
  LOG_LEVEL: import_zod.z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info")
}).superRefine((configuration, context) => {
  if (configuration.JWT_ACCESS_SECRET === configuration.JWT_REFRESH_SECRET) {
    context.addIssue({
      code: import_zod.z.ZodIssueCode.custom,
      path: ["JWT_REFRESH_SECRET"],
      message: "JWT access and refresh secrets must be different."
    });
  }
  if (configuration.COOKIE_SAME_SITE === "none" && !configuration.COOKIE_SECURE) {
    context.addIssue({
      code: import_zod.z.ZodIssueCode.custom,
      path: ["COOKIE_SECURE"],
      message: "COOKIE_SECURE must be true when COOKIE_SAME_SITE is none."
    });
  }
  if (configuration.BUSINESS_DATA_PROVIDER === "google" && !configuration.GOOGLE_MAPS_SERVER_API_KEY) {
    context.addIssue({
      code: import_zod.z.ZodIssueCode.custom,
      path: ["GOOGLE_MAPS_SERVER_API_KEY"],
      message: "GOOGLE_MAPS_SERVER_API_KEY is required when BUSINESS_DATA_PROVIDER=google."
    });
  }
  const googleOAuthValues = [
    configuration.GOOGLE_OAUTH_CLIENT_ID,
    configuration.GOOGLE_OAUTH_CLIENT_SECRET
  ];
  if (googleOAuthValues.some(Boolean) && !googleOAuthValues.every(Boolean)) {
    context.addIssue({
      code: import_zod.z.ZodIssueCode.custom,
      path: ["GOOGLE_OAUTH_CLIENT_ID"],
      message: "GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET must be configured together."
    });
  }
});
var parsedEnvironment = environmentSchema.safeParse(process.env);
if (!parsedEnvironment.success) {
  const messages = parsedEnvironment.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n");
  throw new Error(`Invalid environment configuration:
${messages}`);
}
var env = {
  ...parsedEnvironment.data,
  corsAllowedOrigins: parsedEnvironment.data.CORS_ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean),
  overpassApiUrls: parsedEnvironment.data.OVERPASS_API_URLS.split(",").map((url) => url.trim()).filter(Boolean),
  googleOAuthEnabled: Boolean(
    parsedEnvironment.data.GOOGLE_OAUTH_CLIENT_ID && parsedEnvironment.data.GOOGLE_OAUTH_CLIENT_SECRET
  )
};

// src/infrastructure/database/mongodb.ts
var import_mongoose15 = __toESM(require("mongoose"), 1);

// src/infrastructure/logging/logger.ts
var import_pino = __toESM(require("pino"), 1);
var logger = (0, import_pino.default)({
  level: env.LOG_LEVEL,
  base: {
    service: "leadsphere-server",
    environment: env.NODE_ENV
  },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers.set-cookie",
      "*.password",
      "*.passwordHash",
      "*.token",
      "*.tokenHash",
      "*.JWT_ACCESS_SECRET",
      "*.JWT_REFRESH_SECRET",
      "*.GOOGLE_MAPS_SERVER_API_KEY"
    ],
    censor: "[REDACTED]"
  }
});

// src/modules/admin/admin-audit-log.model.ts
var import_mongoose = require("mongoose");
var adminAuditLogSchema = new import_mongoose.Schema(
  {
    actorUserId: { type: import_mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true, maxlength: 100 },
    targetType: { type: String, required: true, maxlength: 100 },
    targetId: { type: String, maxlength: 200 },
    metadata: { type: import_mongoose.Schema.Types.Mixed },
    requestId: { type: String, required: true, maxlength: 128 }
  },
  { timestamps: true, versionKey: false }
);
adminAuditLogSchema.index({ actorUserId: 1, createdAt: -1 });
adminAuditLogSchema.index({ action: 1, createdAt: -1 });
adminAuditLogSchema.index({ targetType: 1, targetId: 1 });
var AdminAuditLogModel = (0, import_mongoose.model)("AdminAuditLog", adminAuditLogSchema);

// src/modules/auth/refresh-session.model.ts
var import_mongoose2 = require("mongoose");
var refreshSessionSchema = new import_mongoose2.Schema(
  {
    userId: { type: import_mongoose2.Schema.Types.ObjectId, ref: "User", required: true },
    familyId: { type: String, required: true },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    rotatedAt: { type: Date },
    revokedAt: { type: Date },
    replacedBySessionId: { type: import_mongoose2.Schema.Types.ObjectId, ref: "RefreshSession" },
    ipHash: { type: String, select: false },
    userAgent: { type: String, maxlength: 512 }
  },
  { timestamps: true, versionKey: false }
);
refreshSessionSchema.index({ userId: 1, createdAt: -1 });
refreshSessionSchema.index({ familyId: 1 });
refreshSessionSchema.index({ tokenHash: 1 }, { unique: true });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
var RefreshSessionModel = (0, import_mongoose2.model)("RefreshSession", refreshSessionSchema);

// src/modules/exports/export-job.model.ts
var import_mongoose3 = require("mongoose");
var exportStatuses = ["QUEUED", "PROCESSING", "COMPLETED", "FAILED", "EXPIRED"];
var exportJobSchema = new import_mongoose3.Schema(
  {
    userId: { type: import_mongoose3.Schema.Types.ObjectId, ref: "User", required: true },
    searchId: { type: import_mongoose3.Schema.Types.ObjectId, ref: "Search" },
    status: { type: String, required: true, enum: exportStatuses, default: "QUEUED" },
    selectionMode: { type: String, required: true, enum: ["SELECTED", "FILTERED"] },
    allowedColumns: { type: [String], required: true, default: [] },
    recordCount: { type: Number, required: true, min: 0, default: 0 },
    fileName: { type: String, maxlength: 255 },
    mimeType: { type: String, maxlength: 150 },
    fileData: { type: Buffer, select: false },
    storageKey: { type: String, select: false },
    expiresAt: { type: Date },
    errorCode: { type: String, maxlength: 100 },
    completedAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);
exportJobSchema.index({ userId: 1, createdAt: -1 });
exportJobSchema.index({ searchId: 1 });
exportJobSchema.index({ status: 1 });
exportJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
var ExportJobModel = (0, import_mongoose3.model)("ExportJob", exportJobSchema);

// src/modules/field-ops/activity-log.model.ts
var import_mongoose4 = require("mongoose");
var activityLogActions = [
  "CREATED",
  "ASSIGNED",
  "RESCHEDULED",
  "STATUS_CHANGED",
  "COMPLETED",
  "APPROVED",
  "CANCELLED",
  "NOTES_ADDED"
];
var activityLogSchema = new import_mongoose4.Schema(
  {
    visitId: { type: import_mongoose4.Schema.Types.ObjectId, ref: "FieldVisit", required: true, index: true },
    action: { type: String, enum: activityLogActions, required: true },
    performedBy: { type: import_mongoose4.Schema.Types.ObjectId, ref: "User", required: true },
    performedByRole: { type: String, required: true },
    targetUserId: { type: import_mongoose4.Schema.Types.ObjectId, ref: "User", default: null },
    previousValue: { type: String, default: null },
    newValue: { type: String, default: null },
    notes: { type: String, default: "" },
    visitDate: { type: String, required: true }
  },
  { timestamps: true, versionKey: false }
);
activityLogSchema.index({ visitId: 1, createdAt: -1 });
activityLogSchema.index({ visitDate: 1, createdAt: -1 });
activityLogSchema.index({ performedBy: 1, createdAt: -1 });
activityLogSchema.index({ targetUserId: 1, createdAt: -1 }, { sparse: true });
var ActivityLogModel = (0, import_mongoose4.model)("ActivityLog", activityLogSchema);

// src/modules/leads/lead-note.model.ts
var import_mongoose5 = require("mongoose");
var leadNoteSchema = new import_mongoose5.Schema(
  {
    savedLeadId: { type: import_mongoose5.Schema.Types.ObjectId, ref: "SavedLead", required: true },
    userId: { type: import_mongoose5.Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 1e4 }
  },
  { timestamps: true, versionKey: false }
);
leadNoteSchema.index({ savedLeadId: 1, createdAt: -1 });
leadNoteSchema.index({ userId: 1 });
var LeadNoteModel = (0, import_mongoose5.model)("LeadNote", leadNoteSchema);

// src/modules/leads/lead-tag.model.ts
var import_mongoose6 = require("mongoose");
var leadTagSchema = new import_mongoose6.Schema(
  {
    savedLeadId: { type: import_mongoose6.Schema.Types.ObjectId, ref: "SavedLead", required: true },
    userId: { type: import_mongoose6.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    normalizedName: { type: String, required: true, trim: true, lowercase: true, maxlength: 50 }
  },
  { timestamps: true, versionKey: false }
);
leadTagSchema.index({ savedLeadId: 1 });
leadTagSchema.index({ userId: 1 });
leadTagSchema.index({ savedLeadId: 1, normalizedName: 1 }, { unique: true });
var LeadTagModel = (0, import_mongoose6.model)("LeadTag", leadTagSchema);

// src/modules/leads/saved-lead.model.ts
var import_mongoose7 = require("mongoose");
var leadStages = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "MEETING_SCHEDULED",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
  "ON_HOLD"
];
var leadStatuses = [
  "NEW",
  "CONTACTED",
  "INTERESTED",
  "FOLLOW_UP",
  "PROPOSAL",
  "WON",
  "LOST",
  "OPEN",
  "ACTIVE",
  "CLOSED",
  "ARCHIVED"
];
var leadPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL", "URGENT"];
var leadApprovalStatuses = ["NONE", "PENDING_APPROVAL", "APPROVED", "REJECTED"];
var leadSources = ["manual", "google_maps", "field_visit", "import", "other"];
var leadLocationSources = ["manual_pin", "google_places", "geocoded"];
var savedLeadSchema = new import_mongoose7.Schema(
  {
    userId: { type: import_mongoose7.Schema.Types.ObjectId, ref: "User", required: true },
    provider: {
      type: String,
      required: true,
      enum: ["GOOGLE", "OPENSTREETMAP", "MANUAL"],
      default: "OPENSTREETMAP"
    },
    providerPlaceId: { type: String, required: true, trim: true },
    businessSnapshot: { type: import_mongoose7.Schema.Types.Mixed, required: true },
    sourceSearchId: { type: import_mongoose7.Schema.Types.ObjectId, ref: "Search" },
    source: { type: String, enum: leadSources, default: "manual" },
    locationSource: { type: String, enum: leadLocationSources, default: "manual_pin" },
    status: { type: String, required: true, enum: leadStatuses, default: "NEW" },
    stage: { type: String, required: true, enum: leadStages, default: "NEW" },
    priority: { type: String, required: true, enum: leadPriorities, default: "MEDIUM" },
    assignedPerson: { type: String, trim: true, maxlength: 120 },
    assignedToUserId: { type: import_mongoose7.Schema.Types.ObjectId, ref: "User" },
    assignedManagerId: { type: import_mongoose7.Schema.Types.ObjectId, ref: "User" },
    approvalStatus: { type: String, enum: leadApprovalStatuses, default: "NONE" },
    approvedAt: { type: Date },
    approvedByUserId: { type: import_mongoose7.Schema.Types.ObjectId, ref: "User" },
    managerReviewNotes: { type: String, trim: true, maxlength: 1e3 },
    assignedByUserId: { type: import_mongoose7.Schema.Types.ObjectId, ref: "User" },
    assignedAt: { type: Date },
    followUpAt: { type: Date },
    nextFollowUpAt: { type: Date },
    lastActivityAt: { type: Date },
    lastContactedAt: { type: Date },
    estimatedValue: { type: Number, min: 0 },
    userDisplayNameOverride: { type: String, trim: true, maxlength: 200 }
  },
  { timestamps: true, versionKey: false }
);
savedLeadSchema.index({ userId: 1 });
savedLeadSchema.index({ source: 1 });
savedLeadSchema.index({ assignedToUserId: 1 });
savedLeadSchema.index({ assignedManagerId: 1 });
savedLeadSchema.index({ approvalStatus: 1 });
savedLeadSchema.index({ providerPlaceId: 1 });
savedLeadSchema.index({ userId: 1, provider: 1, providerPlaceId: 1 }, { unique: true });
savedLeadSchema.index({ userId: 1, status: 1 });
savedLeadSchema.index({ userId: 1, stage: 1 });
savedLeadSchema.index({ userId: 1, assignedToUserId: 1 });
savedLeadSchema.index({ userId: 1, followUpAt: 1 });
savedLeadSchema.index({ userId: 1, nextFollowUpAt: 1 });
savedLeadSchema.index({ userId: 1, lastActivityAt: -1 });
savedLeadSchema.index({ "businessSnapshot.name": 1, "businessSnapshot.phone": 1 });
savedLeadSchema.index({ "businessSnapshot.name": 1, "businessSnapshot.address.city": 1 });
savedLeadSchema.index({ "businessSnapshot.latitude": 1, "businessSnapshot.longitude": 1 });
var SavedLeadModel = (0, import_mongoose7.model)("SavedLead", savedLeadSchema);

// src/modules/leads/work-assignment.model.ts
var import_mongoose8 = require("mongoose");
var workAssignmentTypes = [
  "VISIT",
  "CALL",
  "FOLLOW_UP",
  "EMAIL",
  "WHATSAPP",
  "TASK"
];
var workAssignmentStatuses = [
  "ASSIGNED",
  "IN_PROGRESS",
  "COMPLETED",
  "PENDING_REVIEW",
  "APPROVED",
  "NEEDS_CORRECTION",
  "REASSIGNED",
  "CANCELLED",
  "OVERDUE"
];
var workAssignmentSchema = new import_mongoose8.Schema(
  {
    leadId: { type: import_mongoose8.Schema.Types.ObjectId, ref: "SavedLead", required: true },
    managerId: { type: import_mongoose8.Schema.Types.ObjectId, ref: "User", required: true },
    assignedToUserId: { type: import_mongoose8.Schema.Types.ObjectId, ref: "User", required: true },
    assignedByUserId: { type: import_mongoose8.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: workAssignmentTypes, required: true },
    status: { type: String, enum: workAssignmentStatuses, required: true, default: "ASSIGNED" },
    priority: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL", "URGENT"],
      default: "MEDIUM"
    },
    scheduledAt: { type: Date, default: null },
    dueAt: { type: Date, default: null },
    instructions: { type: String, trim: true, maxlength: 5e3, default: "" },
    completionNotes: { type: String, trim: true, maxlength: 5e3, default: null },
    previousAssigneeId: { type: import_mongoose8.Schema.Types.ObjectId, ref: "User", default: null },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true, versionKey: false }
);
workAssignmentSchema.index({ leadId: 1, createdAt: -1 });
workAssignmentSchema.index({ managerId: 1, status: 1, dueAt: 1 });
workAssignmentSchema.index({ assignedToUserId: 1, status: 1, dueAt: 1 });
var WorkAssignmentModel = (0, import_mongoose8.model)("WorkAssignment", workAssignmentSchema);

// src/modules/searches/search-place.model.ts
var import_mongoose9 = require("mongoose");
var searchPlaceSchema = new import_mongoose9.Schema(
  {
    searchId: { type: import_mongoose9.Schema.Types.ObjectId, ref: "Search", required: true },
    provider: {
      type: String,
      required: true,
      enum: ["GOOGLE", "OPENSTREETMAP"],
      default: "OPENSTREETMAP"
    },
    providerPlaceId: { type: String, required: true, trim: true },
    distanceMeters: { type: Number, required: true, min: 0 },
    leadScore: { type: Number, required: true, min: 0, max: 100, default: 0 },
    providerSnapshot: { type: import_mongoose9.Schema.Types.Mixed, required: true },
    providerFetchedAt: { type: Date, required: true },
    providerExpiresAt: { type: Date, required: true },
    detailsFetchedAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);
searchPlaceSchema.index({ searchId: 1 });
searchPlaceSchema.index({ providerPlaceId: 1 });
searchPlaceSchema.index({ searchId: 1, provider: 1, providerPlaceId: 1 }, { unique: true });
searchPlaceSchema.index({ searchId: 1, provider: 1, detailsFetchedAt: 1 });
searchPlaceSchema.index({ searchId: 1, leadScore: -1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, distanceMeters: 1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, "providerSnapshot.dataQuality": -1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, "providerSnapshot.name": 1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, "providerSnapshot.category": 1 });
searchPlaceSchema.index({ searchId: 1, "providerSnapshot.type": 1 });
searchPlaceSchema.index({ searchId: 1, "providerSnapshot.phone": 1 });
searchPlaceSchema.index({ searchId: 1, "providerSnapshot.website": 1 });
searchPlaceSchema.index({ searchId: 1, "providerSnapshot.email": 1 });
searchPlaceSchema.index({ providerExpiresAt: 1 });
var SearchPlaceModel = (0, import_mongoose9.model)("SearchPlace", searchPlaceSchema);

// src/modules/searches/search.model.ts
var import_mongoose10 = require("mongoose");
var searchStatuses = [
  "QUEUED",
  "SEARCHING",
  "PROCESSING",
  "DEDUPLICATING",
  "FILTERING",
  "SCORING",
  "ENRICHING",
  "COMPLETED",
  "PARTIAL",
  "FAILED",
  "CANCELLED"
];
var pointSchema = new import_mongoose10.Schema(
  {
    type: { type: String, enum: ["Point"], required: true, default: "Point" },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coordinates) => coordinates.length === 2,
        message: "GeoJSON points require [longitude, latitude]."
      }
    }
  },
  { _id: false }
);
var searchSchema = new import_mongoose10.Schema(
  {
    userId: { type: import_mongoose10.Schema.Types.ObjectId, ref: "User", required: true },
    locationName: { type: String, required: true, trim: true, maxlength: 500 },
    locationPlaceId: { type: String, required: true, trim: true },
    locationProvider: {
      type: String,
      required: true,
      enum: ["GOOGLE", "OPENSTREETMAP"],
      default: "OPENSTREETMAP"
    },
    center: { type: pointSchema, required: true },
    radiusMeters: { type: Number, required: true, min: 100, max: 1e4 },
    businessType: { type: String, trim: true, maxlength: 120 },
    category: { type: String, trim: true, maxlength: 120, default: "Other" },
    scale: {
      type: String,
      enum: ["Micro", "Small", "Medium", "Large", "Enterprise", "Any Scale", "Unknown"],
      default: "Unknown"
    },
    keyword: { type: String, trim: true, maxlength: 200 },
    status: { type: String, required: true, enum: searchStatuses, default: "QUEUED" },
    placesDiscovered: { type: Number, required: true, min: 0, default: 0 },
    duplicatesRemoved: { type: Number, required: true, min: 0, default: 0 },
    uniquePlaces: { type: Number, required: true, min: 0, default: 0 },
    withinRadius: { type: Number, required: true, min: 0, default: 0 },
    requestCount: { type: Number, required: true, min: 0, default: 0 },
    progressPercent: { type: Number, required: true, min: 0, max: 100, default: 0 },
    progressMessage: { type: String, maxlength: 500 },
    cancelRequestedAt: { type: Date },
    summaryStats: {
      withPhone: { type: Number, default: 0 },
      withWebsite: { type: Number, default: 0 },
      withEmail: { type: Number, default: 0 },
      withFullAddress: { type: Number, default: 0 }
    },
    startedAt: { type: Date },
    completedAt: { type: Date },
    errorCode: { type: String, maxlength: 100 }
  },
  { timestamps: true, versionKey: false }
);
searchSchema.index({ userId: 1 });
searchSchema.index({ createdAt: -1 });
searchSchema.index({ status: 1 });
searchSchema.index({ userId: 1, createdAt: -1 });
searchSchema.index({ center: "2dsphere" });
var SearchModel = (0, import_mongoose10.model)("Search", searchSchema);

// src/modules/subscriptions/credit-transaction.model.ts
var import_mongoose11 = require("mongoose");
var creditTransactionSchema = new import_mongoose11.Schema(
  {
    userId: { type: import_mongoose11.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true, enum: ["CREDIT", "DEBIT"] },
    amount: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, maxlength: 200 },
    referenceId: { type: String, maxlength: 200 }
  },
  { timestamps: true, versionKey: false }
);
creditTransactionSchema.index({ userId: 1, createdAt: -1 });
creditTransactionSchema.index({ referenceId: 1 }, { sparse: true });
var CreditTransactionModel = (0, import_mongoose11.model)("CreditTransaction", creditTransactionSchema);

// src/modules/subscriptions/subscription.model.ts
var import_mongoose12 = require("mongoose");
var subscriptionSchema = new import_mongoose12.Schema(
  {
    userId: { type: import_mongoose12.Schema.Types.ObjectId, ref: "User", required: true },
    plan: { type: String, required: true, default: "FREE", maxlength: 50 },
    status: {
      type: String,
      required: true,
      enum: ["ACTIVE", "PAST_DUE", "CANCELLED", "EXPIRED"],
      default: "ACTIVE"
    },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true }
  },
  { timestamps: true, versionKey: false }
);
subscriptionSchema.index({ userId: 1 }, { unique: true });
subscriptionSchema.index({ status: 1, periodEnd: 1 });
var SubscriptionModel = (0, import_mongoose12.model)("Subscription", subscriptionSchema);

// src/modules/usage/api-usage.model.ts
var import_mongoose13 = require("mongoose");
var apiUsageSchema = new import_mongoose13.Schema(
  {
    userId: { type: import_mongoose13.Schema.Types.ObjectId, ref: "User", required: true },
    searchId: { type: import_mongoose13.Schema.Types.ObjectId, ref: "Search" },
    provider: { type: String, required: true, enum: ["GOOGLE", "OPENSTREETMAP"] },
    endpoint: { type: String, required: true, maxlength: 100 },
    requestCount: { type: Number, required: true, min: 1, default: 1 },
    estimatedUnits: { type: Number, required: true, min: 0, default: 1 },
    responseStatus: { type: Number, min: 100, max: 599 },
    occurredAt: { type: Date, required: true, default: Date.now }
  },
  { timestamps: false, versionKey: false }
);
apiUsageSchema.index({ userId: 1 });
apiUsageSchema.index({ searchId: 1 });
apiUsageSchema.index({ endpoint: 1 });
apiUsageSchema.index({ occurredAt: -1 });
apiUsageSchema.index({ userId: 1, occurredAt: -1 });
var ApiUsageModel = (0, import_mongoose13.model)("ApiUsage", apiUsageSchema);

// src/modules/users/user.model.ts
var import_mongoose14 = require("mongoose");
var userRoles = [
  "USER",
  "ADMIN",
  "EXECUTIVE",
  "LEAD_EXECUTIVE_MANAGER",
  "FIELD_EXECUTIVE"
];
var userStatuses = ["ACTIVE", "SUSPENDED", "DELETED"];
var userSchema = new import_mongoose14.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, select: false },
    googleSubject: { type: String, trim: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, enum: userRoles, default: "USER" },
    status: { type: String, required: true, enum: userStatuses, default: "ACTIVE" },
    lastLoginAt: { type: Date },
    // Field-ops hierarchy fields (optional, backward-compatible)
    managerId: { type: import_mongoose14.Schema.Types.ObjectId, ref: "User", default: null },
    teamId: { type: import_mongoose14.Schema.Types.ObjectId, ref: "FieldOpsTeam", default: null },
    employeeId: { type: String, trim: true, maxlength: 50 },
    phone: { type: String, trim: true, maxlength: 20 }
  },
  { timestamps: true, versionKey: false }
);
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ googleSubject: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ managerId: 1 }, { sparse: true });
userSchema.index({ teamId: 1 }, { sparse: true });
userSchema.index({ employeeId: 1 }, { unique: true, sparse: true });
var UserModel = (0, import_mongoose14.model)("User", userSchema);

// src/infrastructure/database/mongodb.ts
var connectPromise = null;
async function connectMongo() {
  import_mongoose15.default.set("strictQuery", true);
  import_mongoose15.default.set("sanitizeFilter", true);
  await import_mongoose15.default.connect(env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== "production",
    serverSelectionTimeoutMS: 1e4
  });
  logger.info("MongoDB connected");
}
function isMongoConnected() {
  return import_mongoose15.default.connection.readyState === import_mongoose15.default.ConnectionStates.connected;
}
async function ensureMongoConnected() {
  if (isMongoConnected()) {
    return;
  }
  if (!connectPromise) {
    connectPromise = connectMongo().catch((error) => {
      connectPromise = null;
      throw error;
    });
  }
  await connectPromise;
}

// src/modules/users/user.repository.ts
var import_mongoose16 = require("mongoose");

// src/modules/users/user.errors.ts
var EmailAlreadyExistsError = class extends Error {
  constructor() {
    super("A user with this email already exists.");
    this.name = "EmailAlreadyExistsError";
  }
};

// src/modules/users/user.repository.ts
function toAuthUser(document) {
  return {
    id: document._id.toString(),
    email: document.email,
    displayName: document.displayName,
    role: document.role,
    managerId: document.managerId ? document.managerId.toString() : null,
    teamId: document.teamId ? document.teamId.toString() : null,
    employeeId: document.employeeId ?? null,
    phone: document.phone ?? null
  };
}
var MongooseUserRepository = class {
  async create(input) {
    try {
      const document = await UserModel.create({
        ...input,
        role: input.role ?? "USER"
      });
      return toAuthUser(document);
    } catch (error) {
      if (error instanceof import_mongoose16.mongo.MongoServerError && error.code === 11e3) {
        throw new EmailAlreadyExistsError();
      }
      throw error;
    }
  }
  async findByEmailWithPassword(email) {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    const document = await UserModel.findOne({ email: clean, status: "ACTIVE" }).select("+passwordHash").lean().exec();
    if (!document) return null;
    return {
      ...toAuthUser(document),
      ...document.passwordHash ? { passwordHash: document.passwordHash } : {},
      status: document.status
    };
  }
  async findActiveById(id) {
    if (!(0, import_mongoose16.isValidObjectId)(id)) return null;
    const document = await UserModel.findOne({ _id: id, status: "ACTIVE" }).lean().exec();
    return document ? toAuthUser(document) : null;
  }
  async findOrCreateGoogleUser(input) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await UserModel.findOne({
      $or: [{ googleSubject: input.subject }, { email: normalizedEmail }]
    }).select("+googleSubject").exec();
    if (existing) {
      if (existing.status !== "ACTIVE") throw new Error("Google account is not active.");
      if (existing.googleSubject && existing.googleSubject !== input.subject) {
        throw new Error("This email is linked to another Google account.");
      }
      existing.googleSubject = input.subject;
      if (!existing.displayName.trim()) existing.displayName = input.displayName;
      await existing.save();
      return toAuthUser(existing);
    }
    try {
      const created = await UserModel.create({
        email: normalizedEmail,
        displayName: input.displayName,
        googleSubject: input.subject,
        role: "USER",
        status: "ACTIVE"
      });
      return toAuthUser(created);
    } catch (error) {
      if (error instanceof import_mongoose16.mongo.MongoServerError && error.code === 11e3) {
        throw new EmailAlreadyExistsError();
      }
      throw error;
    }
  }
  async findByEmployeeId(employeeId) {
    const clean = employeeId.trim();
    if (!clean) return null;
    const document = await UserModel.findOne({
      $or: [
        { employeeId: clean },
        { employeeId: clean.toUpperCase() },
        { employeeId: clean.toLowerCase() }
      ],
      status: "ACTIVE"
    }).lean().exec();
    return document ? toAuthUser(document) : null;
  }
  async findByRole(role, status = "ACTIVE") {
    const documents = await UserModel.find({ role, status }).sort({ displayName: 1 }).lean().exec();
    return documents.map(toAuthUser);
  }
  async findByManagerId(managerId) {
    if (!(0, import_mongoose16.isValidObjectId)(managerId)) return [];
    const documents = await UserModel.find({ managerId, status: "ACTIVE" }).sort({ displayName: 1 }).lean().exec();
    return documents.map(toAuthUser);
  }
  async findByTeamId(teamId) {
    if (!(0, import_mongoose16.isValidObjectId)(teamId)) return [];
    const documents = await UserModel.find({ teamId, status: "ACTIVE" }).sort({ displayName: 1 }).lean().exec();
    return documents.map(toAuthUser);
  }
};

// src/modules/auth/auth.routes.ts
var import_contracts = require("@leadsphere/contracts");
var import_node_crypto2 = require("node:crypto");
var import_express = require("express");
var import_express_rate_limit = require("express-rate-limit");

// src/shared/errors/app-error.ts
var AppError = class extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.name = "AppError";
  }
};

// src/shared/middleware/validate.ts
function validateBody(schema) {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(
        new AppError(400, "VALIDATION_ERROR", "The submitted information is invalid.", {
          fields: result.error.flatten().fieldErrors
        })
      );
      return;
    }
    request.validatedBody = result.data;
    next();
  };
}

// src/modules/auth/auth-cookies.ts
var ACCESS_COOKIE = "ls_access";
var REFRESH_COOKIE = "ls_refresh";
var CSRF_COOKIE = "ls_csrf";
function sharedCookieOptions() {
  return {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    ...env.COOKIE_DOMAIN === void 0 ? {} : { domain: env.COOKIE_DOMAIN }
  };
}
function setAuthCookies(response, tokens) {
  response.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: "/",
    maxAge: 15 * 60 * 1e3
  });
  response.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: "/api/v1/auth",
    expires: tokens.refreshClaims.expiresAt
  });
}
function clearAuthCookies(response) {
  response.clearCookie(ACCESS_COOKIE, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: "/"
  });
  response.clearCookie(REFRESH_COOKIE, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: "/api/v1/auth"
  });
}
function readCookie(request, name) {
  const cookies = request.cookies;
  const value = cookies?.[name];
  return typeof value === "string" ? value : void 0;
}

// src/modules/auth/auth.middleware.ts
function createRequireAuth(authService) {
  return async (request, _response, next) => {
    try {
      const accessToken = readCookie(request, ACCESS_COOKIE);
      if (!accessToken) {
        throw new AppError(401, "AUTHENTICATION_REQUIRED", "Please log in to continue.");
      }
      request.authUser = await authService.authenticateAccess(accessToken);
      next();
    } catch (error) {
      next(error);
    }
  };
}
function requireRole(...roles) {
  return (request, _response, next) => {
    if (!request.authUser) {
      next(new AppError(401, "AUTHENTICATION_REQUIRED", "Please log in to continue."));
      return;
    }
    if (!roles.includes(request.authUser.role)) {
      next(new AppError(403, "INSUFFICIENT_PERMISSIONS", "You do not have permission to do that."));
      return;
    }
    next();
  };
}

// src/modules/auth/csrf.middleware.ts
var import_node_crypto = require("node:crypto");
var csrfHeader = "x-csrf-token";
function csrfCookieOptions() {
  return {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    httpOnly: false,
    path: "/",
    maxAge: 2 * 60 * 60 * 1e3,
    ...env.COOKIE_DOMAIN === void 0 ? {} : { domain: env.COOKIE_DOMAIN }
  };
}
function issueCsrfToken(response) {
  const token = (0, import_node_crypto.randomBytes)(32).toString("base64url");
  response.cookie(CSRF_COOKIE, token, csrfCookieOptions());
  return token;
}
function tokensMatch(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && (0, import_node_crypto.timingSafeEqual)(leftBuffer, rightBuffer);
}
var requireCsrf = (request, _response, next) => {
  const cookieToken = readCookie(request, CSRF_COOKIE);
  const headerToken = request.header(csrfHeader);
  if (!cookieToken || !headerToken || !tokensMatch(cookieToken, headerToken)) {
    next(new AppError(403, "CSRF_TOKEN_INVALID", "The security token is missing or invalid."));
    return;
  }
  next();
};

// src/modules/auth/google-oauth.service.ts
var import_google_auth_library = require("google-auth-library");
var GoogleOAuthService = class {
  enabled = env.googleOAuthEnabled;
  clientId = env.GOOGLE_OAUTH_CLIENT_ID ?? "";
  client = new import_google_auth_library.OAuth2Client({
    clientId: this.clientId,
    clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET ?? "",
    redirectUri: env.GOOGLE_OAUTH_REDIRECT_URI
  });
  createAuthorizationUrl(state, nonce) {
    this.assertEnabled();
    return this.client.generateAuthUrl({
      access_type: "online",
      scope: ["openid", "email", "profile"],
      state,
      nonce,
      prompt: "select_account",
      include_granted_scopes: true
    });
  }
  async exchangeCode(code, expectedNonce) {
    this.assertEnabled();
    try {
      const { tokens } = await this.client.getToken(code);
      if (!tokens.id_token) throw new Error("Google did not return an ID token.");
      const ticket = await this.client.verifyIdToken({
        idToken: tokens.id_token,
        audience: this.clientId
      });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email || payload.email_verified !== true || payload.nonce !== expectedNonce) {
        throw new Error("Google identity claims are incomplete or invalid.");
      }
      return {
        subject: payload.sub,
        email: payload.email.toLowerCase(),
        displayName: payload.name?.trim() || payload.email.split("@")[0] || "Google user"
      };
    } catch (error) {
      throw new AppError(401, "GOOGLE_OAUTH_FAILED", "Google sign-in could not be completed.", {
        cause: error instanceof Error ? error.message : "unknown"
      });
    }
  }
  assertEnabled() {
    if (!this.enabled) {
      throw new AppError(
        503,
        "GOOGLE_OAUTH_NOT_CONFIGURED",
        "Google sign-in has not been configured for this environment."
      );
    }
  }
};

// src/modules/auth/auth.routes.ts
var googleStateCookie = "ls_google_oauth_state";
var googleNonceCookie = "ls_google_oauth_nonce";
function oauthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    maxAge: 10 * 60 * 1e3,
    path: "/api/v1/auth/google",
    ...env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}
  };
}
function clearOAuthCookies(response) {
  const options = oauthCookieOptions();
  response.clearCookie(googleStateCookie, options);
  response.clearCookie(googleNonceCookie, options);
}
function valuesMatch(left, right) {
  if (!left || !right) return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && (0, import_node_crypto2.timingSafeEqual)(leftBuffer, rightBuffer);
}
function createAuthRateLimit(limit, message) {
  return (0, import_express_rate_limit.rateLimit)({
    windowMs: 6e4,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler(request, response) {
      response.status(429).json({
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message,
          requestId: request.id
        }
      });
    }
  });
}
function sessionMetadata(request) {
  const userAgent = request.get("user-agent");
  return {
    ...request.ip === void 0 ? {} : { ipAddress: request.ip },
    ...userAgent === void 0 ? {} : { userAgent }
  };
}
function createAuthRouter(authService, googleOAuth = new GoogleOAuthService()) {
  const router = (0, import_express.Router)();
  const requireAuth = createRequireAuth(authService);
  const loginRateLimit = createAuthRateLimit(
    env.LOGIN_RATE_LIMIT_PER_MINUTE,
    "Too many login attempts. Please wait a minute and try again."
  );
  const registerRateLimit = createAuthRateLimit(
    env.REGISTER_RATE_LIMIT_PER_MINUTE,
    "Too many registration attempts. Please wait a minute and try again."
  );
  router.get("/csrf", (_request, response) => {
    response.json({ csrfToken: issueCsrfToken(response) });
  });
  router.get("/providers", (_request, response) => {
    response.json({ google: googleOAuth.enabled });
  });
  router.get("/google", loginRateLimit, (_request, response) => {
    const state = (0, import_node_crypto2.randomBytes)(32).toString("base64url");
    const nonce = (0, import_node_crypto2.randomBytes)(32).toString("base64url");
    const options = oauthCookieOptions();
    response.cookie(googleStateCookie, state, options);
    response.cookie(googleNonceCookie, nonce, options);
    response.redirect(googleOAuth.createAuthorizationUrl(state, nonce));
  });
  router.get("/google/callback", loginRateLimit, async (request, response) => {
    const state = typeof request.query.state === "string" ? request.query.state : void 0;
    const code = typeof request.query.code === "string" ? request.query.code : void 0;
    const cookies = request.cookies;
    const storedState = typeof cookies?.[googleStateCookie] === "string" ? cookies[googleStateCookie] : void 0;
    const nonce = typeof cookies?.[googleNonceCookie] === "string" ? cookies[googleNonceCookie] : void 0;
    clearOAuthCookies(response);
    if (!code || !nonce || !valuesMatch(state, storedState)) {
      response.redirect(`${env.APP_URL}/login?oauthError=invalid_state`);
      return;
    }
    try {
      const profile = await googleOAuth.exchangeCode(code, nonce);
      const result = await authService.loginWithGoogle(profile, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.redirect(`${env.APP_URL}/dashboard`);
    } catch {
      response.redirect(`${env.APP_URL}/login?oauthError=google_failed`);
    }
  });
  router.post(
    "/register",
    registerRateLimit,
    requireCsrf,
    validateBody(import_contracts.registerRequestSchema),
    async (request, response) => {
      const input = import_contracts.registerRequestSchema.parse(request.validatedBody);
      const result = await authService.register(input, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.status(201).json({ user: result.user });
    }
  );
  router.post(
    "/login",
    loginRateLimit,
    requireCsrf,
    validateBody(import_contracts.loginRequestSchema),
    async (request, response) => {
      const input = import_contracts.loginRequestSchema.parse(request.validatedBody);
      const result = await authService.login(input, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.json({ user: result.user });
    }
  );
  router.post("/refresh", requireCsrf, async (request, response) => {
    const refreshToken = readCookie(request, REFRESH_COOKIE);
    if (!refreshToken) {
      throw new AppError(
        401,
        "REFRESH_TOKEN_REQUIRED",
        "Your session has expired. Please log in again."
      );
    }
    const result = await authService.refresh(refreshToken, sessionMetadata(request));
    setAuthCookies(response, result.tokens);
    issueCsrfToken(response);
    response.json({ user: result.user });
  });
  router.post("/logout", requireCsrf, async (request, response) => {
    await authService.logout(readCookie(request, REFRESH_COOKIE));
    clearAuthCookies(response);
    issueCsrfToken(response);
    response.status(204).send();
  });
  router.get("/me", requireAuth, (request, response) => {
    response.json({ user: request.authUser });
  });
  router.post(
    "/login/executive",
    loginRateLimit,
    requireCsrf,
    validateBody(import_contracts.fieldExecutiveLoginRequestSchema),
    async (request, response) => {
      const input = import_contracts.fieldExecutiveLoginRequestSchema.parse(request.validatedBody);
      const result = await authService.loginFieldExecutive(input, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.json({ user: result.user });
    }
  );
  return router;
}

// src/modules/auth/auth.service.ts
var import_node_crypto4 = require("node:crypto");

// src/modules/field-ops/field-ops.service.ts
var import_node_crypto3 = require("node:crypto");
var import_mongoose20 = require("mongoose");

// src/modules/field-ops/access-code.model.ts
var import_mongoose17 = require("mongoose");
var accessCodeStatuses = ["ACTIVE", "REVOKED", "EXPIRED"];
var accessCodeAssignedTypes = ["MANAGER", "FIELD_EXECUTIVE"];
var accessCodeSchema = new import_mongoose17.Schema(
  {
    hashedCode: { type: String, required: true, select: false },
    displayIdentifier: { type: String, required: true, trim: true, maxlength: 64 },
    assignedTo: { type: import_mongoose17.Schema.Types.ObjectId, ref: "User", required: true },
    assignedType: { type: String, required: true, enum: accessCodeAssignedTypes },
    status: { type: String, required: true, enum: accessCodeStatuses, default: "ACTIVE" },
    expiresAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
    createdBy: { type: import_mongoose17.Schema.Types.ObjectId, ref: "User", required: true },
    failedAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null, select: false }
  },
  { timestamps: true, versionKey: false }
);
accessCodeSchema.index({ assignedTo: 1 });
accessCodeSchema.index({ status: 1 });
accessCodeSchema.index({ expiresAt: 1 }, { sparse: true });
var AccessCodeModel = (0, import_mongoose17.model)("AccessCode", accessCodeSchema);

// src/modules/field-ops/field-visit.model.ts
var import_mongoose18 = require("mongoose");
var fieldVisitStatuses = [
  "SCHEDULED",
  "PENDING",
  "PENDING_APPROVAL",
  "COMPLETED",
  "CANCELLED"
];
var fieldVisitSchema = new import_mongoose18.Schema(
  {
    leadId: { type: import_mongoose18.Schema.Types.ObjectId, ref: "SavedLead", default: null },
    executiveId: { type: import_mongoose18.Schema.Types.ObjectId, ref: "User", required: true },
    teamId: { type: import_mongoose18.Schema.Types.ObjectId, ref: "FieldOpsTeam", default: null },
    managerId: { type: import_mongoose18.Schema.Types.ObjectId, ref: "User", default: null },
    scheduledDate: { type: String, required: true, trim: true },
    scheduledTime: { type: String, trim: true, default: null },
    status: { type: String, required: true, enum: fieldVisitStatuses, default: "SCHEDULED" },
    purpose: { type: String, trim: true, maxlength: 500, default: "Client Visit" },
    notes: { type: String, trim: true, maxlength: 5e3, default: "" },
    visitAddress: { type: String, trim: true, maxlength: 500, default: null },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    completedAt: { type: Date, default: null },
    completionNotes: { type: String, trim: true, maxlength: 5e3, default: "" },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: import_mongoose18.Schema.Types.ObjectId, ref: "User", default: null },
    createdBy: { type: import_mongoose18.Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true, versionKey: false }
);
fieldVisitSchema.index({ executiveId: 1 });
fieldVisitSchema.index({ teamId: 1 }, { sparse: true });
fieldVisitSchema.index({ managerId: 1 }, { sparse: true });
fieldVisitSchema.index({ status: 1 });
fieldVisitSchema.index({ scheduledDate: -1 });
fieldVisitSchema.index({ executiveId: 1, scheduledDate: -1 });
fieldVisitSchema.index({ teamId: 1, scheduledDate: -1 });
fieldVisitSchema.index({ status: 1, scheduledDate: 1 });
var FieldVisitModel = (0, import_mongoose18.model)("FieldVisit", fieldVisitSchema);

// src/modules/field-ops/team.model.ts
var import_mongoose19 = require("mongoose");
var teamStatuses = ["ACTIVE", "INACTIVE"];
var fieldOpsTeamSchema = new import_mongoose19.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    managerId: { type: import_mongoose19.Schema.Types.ObjectId, ref: "User", required: true },
    description: { type: String, trim: true, maxlength: 500, default: null },
    status: { type: String, required: true, enum: teamStatuses, default: "ACTIVE" }
  },
  { timestamps: true, versionKey: false }
);
fieldOpsTeamSchema.index({ managerId: 1 });
fieldOpsTeamSchema.index({ code: 1 }, { unique: true });
fieldOpsTeamSchema.index({ status: 1 });
var FieldOpsTeamModel = (0, import_mongoose19.model)("FieldOpsTeam", fieldOpsTeamSchema);

// src/modules/field-ops/field-ops.service.ts
async function hashCode(code) {
  const { default: argon22 } = await import("argon2");
  return argon22.hash(code, {
    type: argon22.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
}
async function verifyCode(hash, code) {
  try {
    const { default: argon22 } = await import("argon2");
    return await argon22.verify(hash, code);
  } catch {
    return false;
  }
}
async function hashPassword(password) {
  const { default: argon22 } = await import("argon2");
  return argon22.hash(password, {
    type: argon22.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
}
function generateRawCode(prefix = "LS") {
  const rand = (0, import_node_crypto3.randomBytes)(4).toString("hex").toUpperCase();
  return `${prefix}-${rand}`;
}
function serializeVisit(doc, extra) {
  return {
    id: doc._id.toString(),
    leadId: doc.leadId ? doc.leadId.toString() : null,
    executiveId: doc.executiveId.toString(),
    executiveName: extra?.executiveName,
    executiveEmail: extra?.executiveEmail,
    teamId: doc.teamId ? doc.teamId.toString() : null,
    teamName: extra?.teamName,
    managerId: doc.managerId ? doc.managerId.toString() : null,
    managerName: extra?.managerName,
    scheduledDate: doc.scheduledDate,
    scheduledTime: doc.scheduledTime ?? null,
    status: doc.status,
    purpose: doc.purpose ?? "",
    notes: doc.notes ?? "",
    visitAddress: doc.visitAddress ?? null,
    latitude: doc.latitude ?? null,
    longitude: doc.longitude ?? null,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    completionNotes: doc.completionNotes ?? "",
    approvedAt: doc.approvedAt ? new Date(doc.approvedAt).toISOString() : null,
    approvedBy: doc.approvedBy ? doc.approvedBy.toString() : null,
    approvedByName: extra?.approvedByName,
    createdBy: doc.createdBy.toString(),
    createdAt: new Date(doc.createdAt).toISOString()
  };
}
function serializeTeam(doc, managerUser, executiveCount = 0) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    code: doc.code,
    managerId: doc.managerId.toString(),
    managerName: managerUser?.displayName,
    managerEmail: managerUser?.email,
    description: doc.description ?? null,
    status: doc.status,
    executiveCount,
    createdAt: new Date(doc.createdAt).toISOString()
  };
}
function serializeManager(doc, teamCount = 0, executiveCount = 0) {
  return {
    id: doc._id.toString(),
    email: doc.email,
    displayName: doc.displayName,
    phone: doc.phone ?? null,
    employeeId: doc.employeeId ?? null,
    status: doc.status,
    teamCount,
    executiveCount,
    createdAt: new Date(doc.createdAt).toISOString()
  };
}
function serializeAccessCode(doc, user) {
  return {
    id: doc._id.toString(),
    displayIdentifier: doc.displayIdentifier,
    assignedTo: doc.assignedTo.toString(),
    assignedToName: user?.displayName,
    assignedToEmail: user?.email,
    assignedType: doc.assignedType,
    status: doc.status,
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
    lastUsedAt: doc.lastUsedAt ? new Date(doc.lastUsedAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString()
  };
}
function serializeActivityLog(doc, performer, target) {
  return {
    id: doc._id.toString(),
    visitId: doc.visitId.toString(),
    action: doc.action,
    performedBy: doc.performedBy.toString(),
    performedByName: performer?.displayName,
    performedByRole: doc.performedByRole,
    targetUserId: doc.targetUserId ? doc.targetUserId.toString() : null,
    targetUserName: target?.displayName,
    previousValue: doc.previousValue ?? null,
    newValue: doc.newValue ?? null,
    notes: doc.notes ?? "",
    visitDate: doc.visitDate,
    createdAt: new Date(doc.createdAt).toISOString()
  };
}
var FieldOpsService = class {
  // ─── Managers ─────────────────────────────────────────────────────────────
  async createManager(input, adminUserId) {
    const passwordHash = await hashPassword(input.password);
    const employeeId = input.employeeId?.trim() ? input.employeeId.trim() : void 0;
    const phone = input.phone?.trim() ? input.phone.trim() : void 0;
    let doc;
    try {
      doc = await UserModel.create({
        email: input.email.trim().toLowerCase(),
        displayName: input.displayName.trim(),
        passwordHash,
        role: "LEAD_EXECUTIVE_MANAGER",
        ...phone ? { phone } : {},
        ...employeeId ? { employeeId } : {},
        status: "ACTIVE"
      });
    } catch (error) {
      const errStr = String(error);
      if (errStr.includes("employeeId")) {
        throw new AppError(
          409,
          "EMPLOYEE_ID_EXISTS",
          "A manager or user with this Employee ID already exists."
        );
      }
      if (error?.code === 11e3) {
        throw new AppError(
          409,
          "EMAIL_ALREADY_REGISTERED",
          "A user with this email address already exists."
        );
      }
      throw error;
    }
    const rawCode = input.accessCode?.trim() || generateRawCode(input.employeeId ? `MGR-${input.employeeId.toUpperCase()}` : "MGR");
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: doc._id,
      assignedType: "MANAGER",
      createdBy: new import_mongoose20.Types.ObjectId(adminUserId),
      status: "ACTIVE"
    });
    return { ...serializeManager(doc), rawCode };
  }
  async listManagers() {
    const managers = await UserModel.find({ role: "LEAD_EXECUTIVE_MANAGER" }).sort({ displayName: 1 }).lean().exec();
    return Promise.all(
      managers.map(async (m) => {
        const [teamCount, executiveCount] = await Promise.all([
          FieldOpsTeamModel.countDocuments({ managerId: m._id, status: "ACTIVE" }),
          UserModel.countDocuments({ managerId: m._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" })
        ]);
        return serializeManager(m, teamCount, executiveCount);
      })
    );
  }
  async getManager(managerId) {
    if (!(0, import_mongoose20.isValidObjectId)(managerId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Manager not found.");
    const m = await UserModel.findOne({ _id: managerId, role: "LEAD_EXECUTIVE_MANAGER" }).lean().exec();
    if (!m) throw new AppError(404, "RESOURCE_NOT_FOUND", "Manager not found.");
    const [teamCount, executiveCount] = await Promise.all([
      FieldOpsTeamModel.countDocuments({ managerId: m._id, status: "ACTIVE" }),
      UserModel.countDocuments({ managerId: m._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" })
    ]);
    return serializeManager(m, teamCount, executiveCount);
  }
  async resetUserPassword(userId, newPassword, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(userId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");
    const user = await UserModel.findById(userId).exec();
    if (!user) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      if (user.managerId?.toString() !== actorId || user.role !== "FIELD_EXECUTIVE") {
        throw new AppError(
          403,
          "INSUFFICIENT_PERMISSIONS",
          "You can only reset passwords for your team's executives."
        );
      }
    }
    const { default: argon22 } = await import("argon2");
    const passwordHash = await argon22.hash(newPassword, {
      type: argon22.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1
    });
    user.passwordHash = passwordHash;
    await user.save();
  }
  // ─── Teams ────────────────────────────────────────────────────────────────
  async createTeam(input, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(input.managerId))
      throw new AppError(400, "INVALID_MANAGER_ID", "Invalid manager ID.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && input.managerId !== actorId) {
      throw new AppError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "You can only create teams for yourself."
      );
    }
    const manager = await UserModel.findOne({
      _id: input.managerId,
      role: "LEAD_EXECUTIVE_MANAGER",
      status: "ACTIVE"
    }).lean().exec();
    if (!manager) throw new AppError(404, "RESOURCE_NOT_FOUND", "Manager not found.");
    let doc;
    try {
      doc = await FieldOpsTeamModel.create({
        name: input.name,
        code: input.code.toUpperCase(),
        managerId: new import_mongoose20.Types.ObjectId(input.managerId),
        description: input.description ?? null
      });
    } catch (error) {
      if (error?.code === 11e3)
        throw new AppError(409, "TEAM_CODE_EXISTS", "A team with this code already exists.");
      throw error;
    }
    return serializeTeam(doc, manager, 0);
  }
  async listTeams(actorId, actorRole) {
    const query = { status: "ACTIVE" };
    if (actorRole === "LEAD_EXECUTIVE_MANAGER") query.managerId = new import_mongoose20.Types.ObjectId(actorId);
    if (actorRole === "FIELD_EXECUTIVE") {
      const user = await UserModel.findById(actorId).lean().exec();
      if (user?.teamId) query._id = user.teamId;
      else return [];
    }
    const teams = await FieldOpsTeamModel.find(query).sort({ name: 1 }).lean().exec();
    return Promise.all(
      teams.map(async (t) => {
        const [manager, executiveCount] = await Promise.all([
          UserModel.findById(t.managerId).lean().exec(),
          UserModel.countDocuments({ teamId: t._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" })
        ]);
        return serializeTeam(t, manager, executiveCount);
      })
    );
  }
  async updateTeam(teamId, input, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(teamId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const team = await FieldOpsTeamModel.findById(teamId).lean().exec();
    if (!team) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && team.managerId.toString() !== actorId) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only update your own teams.");
    }
    const updated = await FieldOpsTeamModel.findByIdAndUpdate(
      teamId,
      { $set: input },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const [manager, executiveCount] = await Promise.all([
      UserModel.findById(updated.managerId).lean().exec(),
      UserModel.countDocuments({ teamId: updated._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" })
    ]);
    return serializeTeam(updated, manager, executiveCount);
  }
  async addExecutiveToTeam(teamId, input, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(teamId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const team = await FieldOpsTeamModel.findById(teamId).lean().exec();
    if (!team) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && team.managerId.toString() !== actorId) {
      throw new AppError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "You can only add executives to your own teams."
      );
    }
    const passwordHash = await hashPassword(input.password);
    const employeeId = input.employeeId?.trim() ? input.employeeId.trim() : void 0;
    const phone = input.phone?.trim() ? input.phone.trim() : void 0;
    let exec;
    try {
      exec = await UserModel.create({
        email: input.email.trim().toLowerCase(),
        displayName: input.displayName.trim(),
        passwordHash,
        role: "FIELD_EXECUTIVE",
        teamId: new import_mongoose20.Types.ObjectId(teamId),
        managerId: team.managerId,
        ...phone ? { phone } : {},
        ...employeeId ? { employeeId } : {},
        status: "ACTIVE"
      });
    } catch (error) {
      const errStr = String(error);
      if (errStr.includes("employeeId")) {
        throw new AppError(
          409,
          "EMPLOYEE_ID_EXISTS",
          "An executive or user with this Employee ID already exists."
        );
      }
      if (error?.code === 11e3) {
        throw new AppError(
          409,
          "EMAIL_ALREADY_REGISTERED",
          "A user with this email address already exists."
        );
      }
      throw error;
    }
    const rawCode = input.accessCode?.trim() || generateRawCode(input.employeeId ? `EXEC-${input.employeeId.toUpperCase()}` : "EXEC");
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: exec._id,
      assignedType: "FIELD_EXECUTIVE",
      createdBy: new import_mongoose20.Types.ObjectId(actorId),
      status: "ACTIVE"
    });
    return {
      user: {
        id: exec._id.toString(),
        email: exec.email,
        displayName: exec.displayName,
        teamId,
        role: "FIELD_EXECUTIVE"
      },
      rawCode
    };
  }
  async removeExecutiveFromTeam(teamId, executiveUserId, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(teamId) || !(0, import_mongoose20.isValidObjectId)(executiveUserId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Not found.");
    const team = await FieldOpsTeamModel.findById(teamId).lean().exec();
    if (!team) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && team.managerId.toString() !== actorId) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only manage your own teams.");
    }
    await UserModel.findOneAndUpdate(
      { _id: executiveUserId, teamId: new import_mongoose20.Types.ObjectId(teamId), role: "FIELD_EXECUTIVE" },
      { $set: { teamId: null } }
    );
  }
  async listExecutives(actorId, actorRole) {
    const query = { role: "FIELD_EXECUTIVE", status: "ACTIVE" };
    if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      query.managerId = new import_mongoose20.Types.ObjectId(actorId);
    }
    const users = await UserModel.find(query).sort({ displayName: 1 }).lean().exec();
    return Promise.all(
      users.map(async (u) => {
        const team = u.teamId ? await FieldOpsTeamModel.findById(u.teamId).lean().exec() : null;
        const mgr = u.managerId ? await UserModel.findById(u.managerId).lean().exec() : null;
        return {
          id: u._id.toString(),
          displayName: u.displayName ?? "Executive",
          email: u.email ?? "",
          employeeId: u.employeeId ?? void 0,
          phone: u.phone ?? void 0,
          teamId: u.teamId?.toString(),
          teamName: team?.name,
          managerId: u.managerId?.toString(),
          managerName: mgr?.displayName
        };
      })
    );
  }
  // ─── Access Codes ─────────────────────────────────────────────────────────
  async createAccessCode(input, adminUserId) {
    if (!(0, import_mongoose20.isValidObjectId)(input.assignedTo))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");
    const assignedUser = await UserModel.findOne({ _id: input.assignedTo, status: "ACTIVE" }).lean().exec();
    if (!assignedUser) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");
    await AccessCodeModel.updateMany(
      { assignedTo: new import_mongoose20.Types.ObjectId(input.assignedTo), status: "ACTIVE" },
      { $set: { status: "REVOKED" } }
    );
    const prefix = input.assignedType === "MANAGER" ? "MGR" : "EXEC";
    const rawCode = input.customCode?.trim() || generateRawCode(
      assignedUser.employeeId ? `${prefix}-${assignedUser.employeeId.toUpperCase()}` : prefix
    );
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    const doc = await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: new import_mongoose20.Types.ObjectId(input.assignedTo),
      assignedType: input.assignedType,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      createdBy: new import_mongoose20.Types.ObjectId(adminUserId),
      status: "ACTIVE"
    });
    return {
      ...serializeAccessCode(doc, assignedUser),
      rawCode
    };
  }
  async listAccessCodes() {
    const docs = await AccessCodeModel.find().sort({ createdAt: -1 }).lean().exec();
    return Promise.all(
      docs.map(async (doc) => {
        const user = await UserModel.findById(doc.assignedTo).lean().exec();
        return serializeAccessCode(doc, user);
      })
    );
  }
  async regenerateAccessCode(codeId, _adminUserId) {
    if (!(0, import_mongoose20.isValidObjectId)(codeId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const existing = await AccessCodeModel.findById(codeId).lean().exec();
    if (!existing) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const user = await UserModel.findById(existing.assignedTo).lean().exec();
    const prefix = existing.assignedType === "MANAGER" ? "MGR" : "EXEC";
    const rawCode = generateRawCode(
      user?.employeeId ? `${prefix}-${user.employeeId.toUpperCase()}` : prefix
    );
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    const updated = await AccessCodeModel.findByIdAndUpdate(
      codeId,
      {
        $set: {
          hashedCode,
          displayIdentifier,
          status: "ACTIVE",
          failedAttempts: 0,
          lockedUntil: null,
          lastUsedAt: null
        }
      },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    return { ...serializeAccessCode(updated, user), rawCode };
  }
  async setFixedAccessCode(codeId, customCode) {
    if (!(0, import_mongoose20.isValidObjectId)(codeId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const rawCode = customCode.trim();
    if (!rawCode || rawCode.length < 3)
      throw new AppError(400, "INVALID_CODE", "Access code must be at least 3 characters.");
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    const updated = await AccessCodeModel.findByIdAndUpdate(
      codeId,
      {
        $set: {
          hashedCode,
          displayIdentifier,
          status: "ACTIVE",
          failedAttempts: 0,
          lockedUntil: null,
          lastUsedAt: null
        }
      },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const user = await UserModel.findById(updated.assignedTo).lean().exec();
    return { ...serializeAccessCode(updated, user), rawCode };
  }
  async updateAccessCodeStatus(codeId, status) {
    if (!(0, import_mongoose20.isValidObjectId)(codeId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const updated = await AccessCodeModel.findByIdAndUpdate(
      codeId,
      { $set: { status } },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const user = await UserModel.findById(updated.assignedTo).lean().exec();
    return serializeAccessCode(updated, user);
  }
  async verifyAccessCode(userId, rawCode) {
    const clean = rawCode.trim();
    if (!clean || !(0, import_mongoose20.isValidObjectId)(userId)) return false;
    try {
      const docs = await AccessCodeModel.find({
        assignedTo: new import_mongoose20.Types.ObjectId(userId),
        status: "ACTIVE"
      }).select("+hashedCode +lockedUntil +failedAttempts").lean().exec();
      if (!docs || docs.length === 0) return false;
      for (const doc of docs) {
        if (doc.lockedUntil && new Date(doc.lockedUntil).getTime() > Date.now()) continue;
        if (doc.expiresAt && new Date(doc.expiresAt).getTime() < Date.now()) {
          await AccessCodeModel.findByIdAndUpdate(doc._id, { $set: { status: "EXPIRED" } });
          continue;
        }
        const matchDisplay = Boolean(doc.displayIdentifier) && String(doc.displayIdentifier).trim().toLowerCase() === clean.toLowerCase();
        let validHash = false;
        if (doc.hashedCode) {
          validHash = await verifyCode(String(doc.hashedCode), clean);
        }
        if (validHash || matchDisplay) {
          await AccessCodeModel.findByIdAndUpdate(doc._id, {
            $set: { lastUsedAt: /* @__PURE__ */ new Date(), failedAttempts: 0, lockedUntil: null }
          });
          return true;
        }
      }
      const firstDoc = docs[0];
      if (firstDoc) {
        const failedAttempts = (firstDoc.failedAttempts ?? 0) + 1;
        const lockedUntil = failedAttempts >= 5 ? new Date(Date.now() + 15 * 6e4) : null;
        await AccessCodeModel.findByIdAndUpdate(firstDoc._id, {
          $set: { failedAttempts, ...lockedUntil ? { lockedUntil } : {} }
        });
      }
      return false;
    } catch {
      return false;
    }
  }
  // ─── Field Visits ─────────────────────────────────────────────────────────
  async createFieldVisit(input, actorId, actorRole) {
    let executive = null;
    const cleanId = (input.executiveId || actorId).trim();
    if ((0, import_mongoose20.isValidObjectId)(cleanId)) {
      executive = await UserModel.findOne({ _id: cleanId }).lean().exec();
    }
    if (!executive && (0, import_mongoose20.isValidObjectId)(actorId)) {
      executive = await UserModel.findById(actorId).lean().exec();
    }
    if (!executive) {
      throw new AppError(
        404,
        "RESOURCE_NOT_FOUND",
        `Field executive '${input.executiveId}' not found or inactive.`
      );
    }
    if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      if (!executive.managerId || executive.managerId.toString() !== actorId) {
        throw new AppError(
          403,
          "INSUFFICIENT_PERMISSIONS",
          "You can only schedule visits for executives in your teams."
        );
      }
    }
    const doc = await FieldVisitModel.create({
      leadId: input.leadId && (0, import_mongoose20.isValidObjectId)(input.leadId) ? new import_mongoose20.Types.ObjectId(input.leadId) : null,
      executiveId: new import_mongoose20.Types.ObjectId(executive._id.toString()),
      teamId: executive.teamId ? new import_mongoose20.Types.ObjectId(executive.teamId.toString()) : null,
      managerId: executive.managerId ? new import_mongoose20.Types.ObjectId(executive.managerId.toString()) : null,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime ?? null,
      purpose: input.purpose ?? "Client Visit",
      notes: input.notes ?? "",
      visitAddress: input.visitAddress ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      createdBy: new import_mongoose20.Types.ObjectId(actorId),
      status: "SCHEDULED"
    });
    await this.logActivity({
      visitId: doc._id,
      action: "CREATED",
      performedBy: actorId,
      performedByRole: actorRole,
      targetUserId: executive._id,
      newValue: "SCHEDULED",
      notes: input.notes ?? "",
      visitDate: doc.scheduledDate
    });
    return serializeVisit(doc, {
      executiveName: executive.displayName,
      executiveEmail: executive.email
    });
  }
  async listFieldVisits(actorId, actorRole, filters) {
    const query = {};
    if (actorRole === "FIELD_EXECUTIVE" || actorRole === "EXECUTIVE") {
      query.executiveId = new import_mongoose20.Types.ObjectId(actorId);
    } else if (actorRole === "USER") {
      query.$or = [
        { createdBy: new import_mongoose20.Types.ObjectId(actorId) },
        { executiveId: new import_mongoose20.Types.ObjectId(actorId) }
      ];
    } else if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      query.managerId = new import_mongoose20.Types.ObjectId(actorId);
    } else if (actorRole === "ADMIN") {
      if (filters?.managerId && (0, import_mongoose20.isValidObjectId)(filters.managerId))
        query.managerId = new import_mongoose20.Types.ObjectId(filters.managerId);
      if (filters?.teamId && (0, import_mongoose20.isValidObjectId)(filters.teamId))
        query.teamId = new import_mongoose20.Types.ObjectId(filters.teamId);
    }
    if (filters?.status && filters.status !== "all") query.status = filters.status;
    if (filters?.date) query.scheduledDate = filters.date;
    if (filters?.executiveId && (0, import_mongoose20.isValidObjectId)(filters.executiveId) && actorRole !== "FIELD_EXECUTIVE" && actorRole !== "EXECUTIVE")
      query.executiveId = new import_mongoose20.Types.ObjectId(filters.executiveId);
    const docs = await FieldVisitModel.find(query).sort({ scheduledDate: -1, createdAt: -1 }).limit(300).lean().exec();
    return Promise.all(
      docs.map(async (doc) => {
        const exec = await UserModel.findById(doc.executiveId).lean().exec();
        const team = doc.teamId ? await FieldOpsTeamModel.findById(doc.teamId).lean().exec() : null;
        const mgr = doc.managerId ? await UserModel.findById(doc.managerId).lean().exec() : null;
        return serializeVisit(doc, {
          executiveName: exec?.displayName,
          executiveEmail: exec?.email,
          teamName: team?.name,
          managerName: mgr?.displayName
        });
      })
    );
  }
  async getFieldVisit(visitId, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(visitId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = await FieldVisitModel.findById(visitId).lean().exec();
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    if (actorRole === "FIELD_EXECUTIVE" && doc.executiveId.toString() !== actorId) {
      throw new AppError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "You can only view your own field visits."
      );
    }
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && (!doc.managerId || doc.managerId.toString() !== actorId)) {
      throw new AppError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "You can only view visits from your teams."
      );
    }
    const exec = await UserModel.findById(doc.executiveId).lean().exec();
    const team = doc.teamId ? await FieldOpsTeamModel.findById(doc.teamId).lean().exec() : null;
    const mgr = doc.managerId ? await UserModel.findById(doc.managerId).lean().exec() : null;
    return serializeVisit(doc, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      teamName: team?.name,
      managerName: mgr?.displayName
    });
  }
  async completeFieldVisit(visitId, input, executiveId) {
    if (!(0, import_mongoose20.isValidObjectId)(visitId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = await FieldVisitModel.findOne({
      _id: visitId,
      executiveId: new import_mongoose20.Types.ObjectId(executiveId)
    }).lean().exec();
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    if (doc.status === "CANCELLED")
      throw new AppError(409, "VISIT_CANCELLED", "Cannot complete a cancelled visit.");
    if (doc.status === "COMPLETED")
      throw new AppError(409, "ALREADY_COMPLETED", "This visit is already completed.");
    const newStatus = doc.managerId ? "PENDING_APPROVAL" : "COMPLETED";
    const updated = await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: {
          status: newStatus,
          completedAt: /* @__PURE__ */ new Date(),
          completionNotes: input.completionNotes ?? "",
          ...typeof input.latitude === "number" ? { latitude: input.latitude } : {},
          ...typeof input.longitude === "number" ? { longitude: input.longitude } : {}
        }
      },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    await this.logActivity({
      visitId: updated._id,
      action: "COMPLETED",
      performedBy: executiveId,
      performedByRole: "FIELD_EXECUTIVE",
      targetUserId: updated.managerId ?? null,
      previousValue: doc.status,
      newValue: newStatus,
      notes: input.completionNotes ?? "",
      visitDate: updated.scheduledDate
    });
    const exec = await UserModel.findById(updated.executiveId).lean().exec();
    const mgr = updated.managerId ? await UserModel.findById(updated.managerId).lean().exec() : null;
    return serializeVisit(updated, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      managerName: mgr?.displayName
    });
  }
  async approveFieldVisit(visitId, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(visitId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = await FieldVisitModel.findById(visitId).lean().exec();
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && (!doc.managerId || doc.managerId.toString() !== actorId)) {
      throw new AppError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "You can only approve visits from your teams."
      );
    }
    const updated = await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: {
          status: "COMPLETED",
          approvedAt: /* @__PURE__ */ new Date(),
          approvedBy: new import_mongoose20.Types.ObjectId(actorId)
        }
      },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    await this.logActivity({
      visitId: updated._id,
      action: "APPROVED",
      performedBy: actorId,
      performedByRole: actorRole,
      targetUserId: updated.executiveId,
      previousValue: doc.status,
      newValue: "COMPLETED",
      visitDate: updated.scheduledDate
    });
    const exec = await UserModel.findById(updated.executiveId).lean().exec();
    const mgr = updated.managerId ? await UserModel.findById(updated.managerId).lean().exec() : null;
    const approver = await UserModel.findById(actorId).lean().exec();
    return serializeVisit(updated, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      managerName: mgr?.displayName,
      approvedByName: approver?.displayName
    });
  }
  async cancelFieldVisit(visitId, actorId, actorRole) {
    if (!(0, import_mongoose20.isValidObjectId)(visitId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = await FieldVisitModel.findById(visitId).lean().exec();
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && (!doc.managerId || doc.managerId.toString() !== actorId)) {
      throw new AppError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "You can only cancel visits from your teams."
      );
    }
    if (doc.status === "COMPLETED")
      throw new AppError(409, "ALREADY_COMPLETED", "Cannot cancel a completed visit.");
    if (doc.status === "CANCELLED")
      throw new AppError(409, "ALREADY_CANCELLED", "Visit is already cancelled.");
    const updated = await FieldVisitModel.findByIdAndUpdate(
      visitId,
      { $set: { status: "CANCELLED" } },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    await this.logActivity({
      visitId: updated._id,
      action: "CANCELLED",
      performedBy: actorId,
      performedByRole: actorRole,
      targetUserId: updated.executiveId,
      previousValue: doc.status,
      newValue: "CANCELLED",
      visitDate: updated.scheduledDate
    });
    const exec = await UserModel.findById(updated.executiveId).lean().exec();
    return serializeVisit(updated, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email
    });
  }
  async getDateStats(date, actorId, actorRole, filters) {
    const query = this.buildVisitScope(actorId, actorRole, filters);
    query.scheduledDate = date;
    const [total, scheduled, pending, pendingApproval, completed, cancelled] = await Promise.all([
      FieldVisitModel.countDocuments(query),
      FieldVisitModel.countDocuments({ ...query, status: "SCHEDULED" }),
      FieldVisitModel.countDocuments({ ...query, status: "PENDING" }),
      FieldVisitModel.countDocuments({ ...query, status: "PENDING_APPROVAL" }),
      FieldVisitModel.countDocuments({ ...query, status: "COMPLETED" }),
      FieldVisitModel.countDocuments({ ...query, status: "CANCELLED" })
    ]);
    return {
      date,
      total,
      scheduled,
      pending,
      pendingApproval,
      completed,
      cancelled,
      completionRate: total > 0 ? Math.round(completed / total * 100) : 0
    };
  }
  async getMonthSummary(year, month, actorId, actorRole, filters) {
    const start = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const end = `${year}-${String(month).padStart(2, "0")}-${String(endDate).padStart(2, "0")}`;
    const rows = await FieldVisitModel.aggregate([
      {
        $match: {
          ...this.buildVisitScope(actorId, actorRole, filters),
          scheduledDate: { $gte: start, $lte: end }
        }
      },
      { $group: { _id: { date: "$scheduledDate", status: "$status" }, count: { $sum: 1 } } }
    ]).exec();
    const days = {};
    for (const row of rows) {
      const day = days[row._id.date] ??= { total: 0, scheduled: 0, pending: 0, completed: 0 };
      day.total += row.count;
      if (row._id.status === "SCHEDULED") day.scheduled += row.count;
      if (row._id.status === "PENDING" || row._id.status === "PENDING_APPROVAL")
        day.pending += row.count;
      if (row._id.status === "COMPLETED") day.completed += row.count;
    }
    return { month: `${year}-${String(month).padStart(2, "0")}`, days };
  }
  async listActivityLogs(date, actorId, actorRole, filters) {
    const scope = this.buildVisitScope(
      actorId,
      actorRole,
      filters?.executiveId ? { executiveId: filters.executiveId } : void 0
    );
    const visits = await FieldVisitModel.find(scope).select("_id").lean().exec();
    const visitIds = visits.map((visit) => String(visit._id)).filter((id) => /^[a-f\d]{24}$/i.test(id)).map((id) => new import_mongoose20.Types.ObjectId(id));
    if (!visitIds.length) return [];
    const allowedVisitIds = new Set(visitIds.map((id) => id.toString()));
    const logs = await ActivityLogModel.find({ visitDate: date }).sort({ createdAt: -1 }).limit(500).lean().exec();
    const scopedLogs = logs.filter((log) => allowedVisitIds.has(String(log.visitId))).slice(0, 100);
    const userIds = [
      ...new Set(
        scopedLogs.flatMap(
          (log) => [log.performedBy, log.targetUserId].filter(Boolean).map(String)
        )
      )
    ];
    const users = userIds.length ? await UserModel.find({ _id: { $in: userIds } }).lean().exec() : [];
    const userMap = new Map(
      users.map((user) => [user._id.toString(), user])
    );
    return scopedLogs.map(
      (log) => serializeActivityLog(
        log,
        userMap.get(log.performedBy.toString()),
        log.targetUserId ? userMap.get(log.targetUserId.toString()) : null
      )
    );
  }
  buildVisitScope(actorId, actorRole, filters) {
    const query = {};
    if (actorRole === "FIELD_EXECUTIVE" || actorRole === "EXECUTIVE")
      query.executiveId = new import_mongoose20.Types.ObjectId(actorId);
    else if (actorRole === "LEAD_EXECUTIVE_MANAGER") query.managerId = new import_mongoose20.Types.ObjectId(actorId);
    if (filters?.executiveId && (0, import_mongoose20.isValidObjectId)(filters.executiveId) && actorRole !== "FIELD_EXECUTIVE" && actorRole !== "EXECUTIVE")
      query.executiveId = new import_mongoose20.Types.ObjectId(filters.executiveId);
    if (filters?.teamId && (0, import_mongoose20.isValidObjectId)(filters.teamId))
      query.teamId = new import_mongoose20.Types.ObjectId(filters.teamId);
    return query;
  }
  async logActivity(input) {
    await ActivityLogModel.create(input);
  }
  async getFieldVisitStats(actorId, actorRole) {
    const query = {};
    if (actorRole === "FIELD_EXECUTIVE" || actorRole === "EXECUTIVE")
      query.executiveId = new import_mongoose20.Types.ObjectId(actorId);
    else if (actorRole === "USER")
      query.$or = [
        { createdBy: new import_mongoose20.Types.ObjectId(actorId) },
        { executiveId: new import_mongoose20.Types.ObjectId(actorId) }
      ];
    else if (actorRole === "LEAD_EXECUTIVE_MANAGER") query.managerId = new import_mongoose20.Types.ObjectId(actorId);
    const now = /* @__PURE__ */ new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const today = `${y}-${m}-${day}`;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    const wy = weekStart.getFullYear();
    const wm = String(weekStart.getMonth() + 1).padStart(2, "0");
    const wday = String(weekStart.getDate()).padStart(2, "0");
    const weekStartStr = `${wy}-${wm}-${wday}`;
    const [total, scheduled, pending, completed, cancelled, todayVisits, thisWeekVisits] = await Promise.all([
      FieldVisitModel.collection.countDocuments(query),
      FieldVisitModel.collection.countDocuments({ ...query, status: "SCHEDULED" }),
      FieldVisitModel.collection.countDocuments({ ...query, status: "PENDING" }),
      FieldVisitModel.collection.countDocuments({ ...query, status: "COMPLETED" }),
      FieldVisitModel.collection.countDocuments({ ...query, status: "CANCELLED" }),
      FieldVisitModel.collection.countDocuments({ ...query, scheduledDate: today }),
      FieldVisitModel.collection.countDocuments({
        ...query,
        scheduledDate: { $gte: weekStartStr }
      })
    ]);
    const completionRate = total > 0 ? Math.round(completed / total * 100) : 0;
    return {
      total,
      scheduled,
      pending,
      completed,
      cancelled,
      todayVisits,
      thisWeekVisits,
      completionRate
    };
  }
  async transitionOverdueVisitsToPending() {
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const result = await FieldVisitModel.collection.updateMany(
      { status: "SCHEDULED", scheduledDate: { $lt: today } },
      { $set: { status: "PENDING" } }
    );
    return result.modifiedCount;
  }
};

// src/modules/auth/auth.service.ts
var invalidPasswordHashPromise = import("argon2").then(
  async ({ default: argon22 }) => argon22.hash("invalid-login-password-for-timing-equalization", {
    type: argon22.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  })
);
function hashToken(token) {
  return (0, import_node_crypto4.createHash)("sha256").update(token).digest("hex");
}
function hashIp(ipAddress, secret) {
  return ipAddress === void 0 ? void 0 : (0, import_node_crypto4.createHmac)("sha256", secret).update(ipAddress).digest("hex");
}
var AuthService = class {
  constructor(users, sessions, passwords, tokens, configuration) {
    this.users = users;
    this.sessions = sessions;
    this.passwords = passwords;
    this.tokens = tokens;
    this.configuration = configuration;
  }
  async register(input, metadata) {
    const passwordHash = await this.passwords.hash(input.password);
    let user;
    try {
      user = await this.users.create({
        email: input.email,
        displayName: input.displayName,
        passwordHash
      });
    } catch (error) {
      if (error instanceof EmailAlreadyExistsError) {
        throw new AppError(
          409,
          "EMAIL_ALREADY_REGISTERED",
          "An account with this email already exists."
        );
      }
      throw error;
    }
    return { user, tokens: await this.issueTokens(user, (0, import_node_crypto4.randomUUID)(), metadata) };
  }
  async login(input, metadata) {
    const user = await this.users.findByEmailWithPassword(input.email);
    const passwordHash = user?.passwordHash ?? await invalidPasswordHashPromise;
    const passwordValid = await this.passwords.verify(passwordHash, input.password);
    if (!user || !passwordValid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "The email or password is incorrect.");
    }
    const authUser = {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role
    };
    return { user: authUser, tokens: await this.issueTokens(authUser, (0, import_node_crypto4.randomUUID)(), metadata) };
  }
  async loginFieldExecutive(input, metadata) {
    const fieldOps = new FieldOpsService();
    const cleanLogin = input.login.trim();
    const cleanPassword = input.password.trim();
    const cleanAccessCode = input.accessCode.trim();
    let userRecord = await this.users.findByEmailWithPassword(cleanLogin);
    if (!userRecord) {
      const byEmployeeId = await this.users.findByEmployeeId(cleanLogin);
      if (byEmployeeId) {
        userRecord = await this.users.findByEmailWithPassword(byEmployeeId.email);
      }
    }
    const passwordHash = userRecord?.passwordHash ?? await invalidPasswordHashPromise;
    const passwordValid = await this.passwords.verify(passwordHash, cleanPassword);
    if (!userRecord || !passwordValid) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "The login credentials (email/ID or password) are incorrect."
      );
    }
    const allowedRoles = [
      "FIELD_EXECUTIVE",
      "LEAD_EXECUTIVE_MANAGER",
      "EXECUTIVE",
      "ADMIN"
    ];
    if (!allowedRoles.includes(
      userRecord.role
    )) {
      throw new AppError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "This portal is strictly for Field Executives, Managers, and Administrators."
      );
    }
    const codeValid = await fieldOps.verifyAccessCode(userRecord.id, cleanAccessCode);
    if (!codeValid) {
      throw new AppError(
        401,
        "INVALID_ACCESS_CODE",
        "The access code is invalid, expired, or revoked. Please check your assigned fixed access code."
      );
    }
    const authUser = {
      id: userRecord.id,
      email: userRecord.email,
      displayName: userRecord.displayName,
      role: userRecord.role,
      managerId: userRecord.managerId,
      teamId: userRecord.teamId,
      employeeId: userRecord.employeeId,
      phone: userRecord.phone
    };
    return { user: authUser, tokens: await this.issueTokens(authUser, (0, import_node_crypto4.randomUUID)(), metadata) };
  }
  async loginWithGoogle(profile, metadata) {
    try {
      const user = await this.users.findOrCreateGoogleUser(profile);
      return { user, tokens: await this.issueTokens(user, (0, import_node_crypto4.randomUUID)(), metadata) };
    } catch (error) {
      if (error instanceof EmailAlreadyExistsError) {
        throw new AppError(
          409,
          "OAUTH_ACCOUNT_CONFLICT",
          "This email is already linked to another account."
        );
      }
      throw error;
    }
  }
  async refresh(refreshToken, metadata) {
    const claims = await this.tokens.verifyRefreshToken(refreshToken);
    const currentSession = await this.sessions.findById(claims.sessionId);
    if (!currentSession || currentSession.familyId !== claims.familyId || currentSession.userId !== claims.userId) {
      throw new AppError(
        401,
        "INVALID_REFRESH_SESSION",
        "Your session has expired. Please log in again."
      );
    }
    const replacementId = this.sessions.nextId();
    const consumed = await this.sessions.consume(
      claims.sessionId,
      hashToken(refreshToken),
      replacementId
    );
    if (!consumed) {
      await this.sessions.revokeFamily(currentSession.familyId);
      throw new AppError(
        401,
        "REFRESH_TOKEN_REUSED",
        "This session was revoked because an old refresh token was reused."
      );
    }
    const user = await this.users.findActiveById(claims.userId);
    if (!user) {
      await this.sessions.revokeFamily(currentSession.familyId);
      throw new AppError(401, "ACCOUNT_UNAVAILABLE", "This account is not available.");
    }
    try {
      return {
        user,
        tokens: await this.issueTokens(user, currentSession.familyId, metadata, replacementId)
      };
    } catch (error) {
      await this.sessions.revokeFamily(currentSession.familyId);
      throw error;
    }
  }
  async logout(refreshToken) {
    if (!refreshToken) return;
    let claims;
    try {
      claims = await this.tokens.verifyRefreshToken(refreshToken);
    } catch {
      return;
    }
    const session = await this.sessions.findById(claims.sessionId);
    if (session?.familyId === claims.familyId) {
      await this.sessions.revokeFamily(claims.familyId);
    }
  }
  async authenticateAccess(accessToken) {
    const claims = await this.tokens.verifyAccessToken(accessToken);
    const user = await this.users.findActiveById(claims.userId);
    if (!user || user.role !== claims.role) {
      throw new AppError(401, "ACCOUNT_UNAVAILABLE", "This account is not available.");
    }
    return user;
  }
  async issueTokens(user, familyId, metadata, sessionId = this.sessions.nextId()) {
    const sessionTtlMs = user.role === "ADMIN" ? 24 * 60 * 60 * 1e3 : 1 * 60 * 60 * 1e3;
    const expiresAt = new Date(Date.now() + sessionTtlMs);
    const refresh = await this.tokens.createRefreshToken({
      sessionId,
      familyId,
      userId: user.id,
      expiresAt
    });
    const ipHash = hashIp(metadata.ipAddress, this.configuration.metadataHashSecret);
    await this.sessions.create({
      id: sessionId,
      userId: user.id,
      familyId,
      tokenHash: hashToken(refresh.token),
      expiresAt,
      ...ipHash === void 0 ? {} : { ipHash },
      ...metadata.userAgent === void 0 ? {} : { userAgent: metadata.userAgent.slice(0, 512) }
    });
    return {
      accessToken: await this.tokens.createAccessToken(user.id, user.role),
      refreshToken: refresh.token,
      refreshClaims: refresh.claims
    };
  }
};

// src/modules/auth/password.service.ts
var import_argon2 = __toESM(require("argon2"), 1);
var ArgonPasswordService = class {
  hash(password) {
    return import_argon2.default.hash(password, {
      type: import_argon2.default.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1
    });
  }
  async verify(hash, password) {
    try {
      return await import_argon2.default.verify(hash, password);
    } catch {
      return false;
    }
  }
};

// src/modules/auth/refresh-session.repository.ts
var import_mongoose21 = __toESM(require("mongoose"), 1);
var MongooseRefreshSessionRepository = class {
  nextId() {
    return new import_mongoose21.Types.ObjectId().toString();
  }
  async create(input) {
    await RefreshSessionModel.create({
      _id: input.id,
      userId: input.userId,
      familyId: input.familyId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      ...input.ipHash === void 0 ? {} : { ipHash: input.ipHash },
      ...input.userAgent === void 0 ? {} : { userAgent: input.userAgent }
    });
  }
  async consume(id, tokenHash, replacementId) {
    const result = await RefreshSessionModel.updateOne(
      {
        _id: id,
        tokenHash,
        rotatedAt: import_mongoose21.default.trusted({ $exists: false }),
        revokedAt: import_mongoose21.default.trusted({ $exists: false }),
        expiresAt: import_mongoose21.default.trusted({ $gt: /* @__PURE__ */ new Date() })
      },
      {
        $set: {
          rotatedAt: /* @__PURE__ */ new Date(),
          replacedBySessionId: replacementId
        }
      }
    ).exec();
    return result.modifiedCount === 1;
  }
  async findById(id) {
    const session = await RefreshSessionModel.findById(id).select("+tokenHash").lean().exec();
    if (!session) return null;
    return {
      id: session._id.toString(),
      userId: session.userId.toString(),
      familyId: session.familyId,
      tokenHash: session.tokenHash,
      expiresAt: session.expiresAt,
      ...session.rotatedAt == null ? {} : { rotatedAt: session.rotatedAt },
      ...session.revokedAt == null ? {} : { revokedAt: session.revokedAt }
    };
  }
  async revokeFamily(familyId) {
    await RefreshSessionModel.updateMany(
      { familyId, revokedAt: import_mongoose21.default.trusted({ $exists: false }) },
      { $set: { revokedAt: /* @__PURE__ */ new Date() } }
    ).exec();
  }
  async revokeSession(id) {
    await RefreshSessionModel.updateOne(
      { _id: id, revokedAt: import_mongoose21.default.trusted({ $exists: false }) },
      { $set: { revokedAt: /* @__PURE__ */ new Date() } }
    ).exec();
  }
};

// src/modules/auth/token.service.ts
var import_node_crypto5 = require("node:crypto");
var import_jose = require("jose");
var issuer = "leadsphere-api";
var audience = "leadsphere-web";
var TokenService = class {
  accessSecret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  refreshSecret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);
  async createAccessToken(userId, role) {
    return new import_jose.SignJWT({ type: "access", role }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setIssuer(issuer).setAudience(audience).setSubject(userId).setJti((0, import_node_crypto5.randomUUID)()).setIssuedAt().setExpirationTime(env.JWT_ACCESS_TTL).sign(this.accessSecret);
  }
  async createRefreshToken(input) {
    const tokenId = (0, import_node_crypto5.randomUUID)();
    const token = await new import_jose.SignJWT({
      type: "refresh",
      sid: input.sessionId,
      fid: input.familyId
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setIssuer(issuer).setAudience(audience).setSubject(input.userId).setJti(tokenId).setIssuedAt().setExpirationTime(Math.floor(input.expiresAt.getTime() / 1e3)).sign(this.refreshSecret);
    return {
      token,
      claims: { ...input, tokenId }
    };
  }
  async verifyAccessToken(token) {
    try {
      const { payload } = await (0, import_jose.jwtVerify)(token, this.accessSecret, { issuer, audience });
      if (payload.type !== "access" || typeof payload.sub !== "string" || payload.role !== "USER" && payload.role !== "ADMIN" && payload.role !== "EXECUTIVE" && payload.role !== "LEAD_EXECUTIVE_MANAGER" && payload.role !== "FIELD_EXECUTIVE") {
        throw new Error("Invalid access claims");
      }
      return { userId: payload.sub, role: payload.role };
    } catch (error) {
      if (error instanceof import_jose.errors.JOSEError || error instanceof Error) {
        throw new AppError(401, "INVALID_ACCESS_TOKEN", "Your session is invalid or has expired.");
      }
      throw error;
    }
  }
  async verifyRefreshToken(token) {
    try {
      const { payload } = await (0, import_jose.jwtVerify)(token, this.refreshSecret, { issuer, audience });
      if (payload.type !== "refresh" || typeof payload.sub !== "string" || typeof payload.sid !== "string" || typeof payload.fid !== "string" || typeof payload.jti !== "string" || typeof payload.exp !== "number") {
        throw new Error("Invalid refresh claims");
      }
      return {
        sessionId: payload.sid,
        familyId: payload.fid,
        userId: payload.sub,
        tokenId: payload.jti,
        expiresAt: new Date(payload.exp * 1e3)
      };
    } catch (error) {
      if (error instanceof import_jose.errors.JOSEError || error instanceof Error) {
        throw new AppError(
          401,
          "INVALID_REFRESH_TOKEN",
          "Your session has expired. Please log in again."
        );
      }
      throw error;
    }
  }
};

// src/modules/auth/auth.module.ts
function createAuthModule(providedAuthService, providedGoogleOAuth) {
  const authService = providedAuthService ?? new AuthService(
    new MongooseUserRepository(),
    new MongooseRefreshSessionRepository(),
    new ArgonPasswordService(),
    new TokenService(),
    {
      refreshTtlDays: env.JWT_REFRESH_TTL_DAYS,
      metadataHashSecret: env.JWT_REFRESH_SECRET
    }
  );
  return {
    authService,
    router: createAuthRouter(authService, providedGoogleOAuth)
  };
}

// src/modules/health/health.routes.ts
var import_express2 = require("express");
function createHealthRouter(healthService) {
  const router = (0, import_express2.Router)();
  router.get("/", (_request, response) => {
    const health = healthService.getHealth();
    response.status(health.status === "ok" ? 200 : 503).json(health);
  });
  return router;
}

// src/infrastructure/redis/redis.ts
var import_ioredis = require("ioredis");
var redis = new import_ioredis.Redis(env.REDIS_URL, {
  enableReadyCheck: true,
  lazyConnect: true,
  maxRetriesPerRequest: null
});
redis.on("error", (error) => {
  logger.error({ err: error }, "Redis connection error");
});
function isRedisConnected() {
  return redis.status === "ready";
}

// src/modules/health/health.service.ts
var defaultChecks = {
  isDatabaseConnected: isMongoConnected,
  isRedisConnected
};
var HealthService = class {
  constructor(checks = defaultChecks) {
    this.checks = checks;
  }
  getHealth() {
    const databaseConnected = this.checks.isDatabaseConnected();
    const redisConnected = this.checks.isRedisConnected();
    return {
      status: databaseConnected && redisConnected ? "ok" : "degraded",
      database: databaseConnected ? "connected" : "disconnected",
      redis: redisConnected ? "connected" : "disconnected",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};

// src/shared/middleware/error-handler.ts
var import_zod2 = require("zod");
var errorHandler = (error, request, response, _next) => {
  void _next;
  const requestId = request.id;
  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        requestId,
        ...error.details === void 0 ? {} : { details: error.details }
      }
    });
    return;
  }
  if (error instanceof import_zod2.ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "The submitted information is invalid.",
        requestId,
        details: { fields: error.flatten().fieldErrors }
      }
    });
    return;
  }
  request.log.error({ err: error }, "Unhandled request error");
  response.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred.",
      requestId
    }
  });
};

// src/shared/middleware/not-found.ts
var notFoundHandler = (request, response) => {
  response.status(404).json({
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "The requested endpoint does not exist.",
      requestId: request.id
    }
  });
};

// src/modules/locations/location.routes.ts
var import_express3 = require("express");
var import_express_rate_limit2 = require("express-rate-limit");
var import_zod3 = require("zod");

// src/modules/locations/location.service.ts
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function normalizeQuery(query) {
  return query.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-IN");
}
function delay(milliseconds) {
  return new Promise((resolve2) => setTimeout(resolve2, milliseconds));
}
var LocationService = class {
  constructor(cache = redis, fetcher = fetch) {
    this.cache = cache;
    this.fetcher = fetcher;
  }
  async search(query) {
    const normalizedQuery = normalizeQuery(query);
    const key = `location:${env.BUSINESS_DATA_PROVIDER}:${normalizedQuery}`;
    const cached = await this.cache.get(key);
    if (cached) return JSON.parse(cached);
    const googleKey = env.GOOGLE_MAPS_SERVER_API_KEY || process.env.VITE_GOOGLE_MAPS_BROWSER_KEY;
    if (env.BUSINESS_DATA_PROVIDER === "google" && googleKey) {
      const controller2 = new AbortController();
      const timeout2 = setTimeout(() => controller2.abort(), 1e4);
      try {
        const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query.trim())}&key=${googleKey}`;
        const geocodeResponse = await this.fetcher(geocodeUrl, { signal: controller2.signal });
        if (geocodeResponse.ok) {
          const geocodeData = await geocodeResponse.json();
          if (Array.isArray(geocodeData.results) && geocodeData.results.length > 0) {
            const results = geocodeData.results.slice(0, 5).map((item) => ({
              id: item.place_id,
              displayName: item.formatted_address,
              latitude: item.geometry.location.lat,
              longitude: item.geometry.location.lng,
              type: "google_geocode",
              address: {}
            }));
            await this.cache.set(
              key,
              JSON.stringify(results),
              "EX",
              env.OSM_SEARCH_CACHE_TTL_SECONDS
            );
            return results;
          }
        }
        const textSearchUrl = "https://places.googleapis.com/v1/places:searchText";
        const textSearchResponse = await this.fetcher(textSearchUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": googleKey,
            "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location"
          },
          body: JSON.stringify({ textQuery: query.trim(), maxResultCount: 5 }),
          signal: controller2.signal
        });
        if (textSearchResponse.ok) {
          const textData = await textSearchResponse.json();
          const textPlaces = textData.places ?? [];
          if (textPlaces.length > 0) {
            const results = textPlaces.filter((p) => p.location?.latitude && p.location?.longitude).map((p) => ({
              id: p.id || Math.random().toString(36).substring(2, 9),
              displayName: p.displayName?.text ? `${p.displayName.text}${p.formattedAddress ? ", " + p.formattedAddress : ""}` : p.formattedAddress ?? query.trim(),
              latitude: p.location.latitude,
              longitude: p.location.longitude,
              type: "google_geocode",
              address: {}
            }));
            if (results.length > 0) {
              await this.cache.set(
                key,
                JSON.stringify(results),
                "EX",
                env.OSM_SEARCH_CACHE_TTL_SECONDS
              );
              return results;
            }
          }
        }
      } catch {
      } finally {
        clearTimeout(timeout2);
      }
    }
    await this.acquirePublicServiceSlot();
    const url = new URL("/search", env.NOMINATIM_BASE_URL);
    url.searchParams.set("q", query.trim());
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("limit", "5");
    url.searchParams.set("countrycodes", "in");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2e4);
    try {
      const response = await this.fetcher(url, {
        headers: { "user-agent": env.OSM_USER_AGENT, accept: "application/json" },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`Nominatim response ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload)) throw new Error("Invalid Nominatim response");
      const results = payload.flatMap((item) => {
        if (!isRecord(item) || typeof item.place_id !== "number" || typeof item.display_name !== "string")
          return [];
        const latitude = Number(item.lat);
        const longitude = Number(item.lon);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
        const address = isRecord(item.address) ? Object.fromEntries(
          Object.entries(item.address).filter(
            (entry) => typeof entry[1] === "string"
          )
        ) : {};
        return [
          {
            id: String(item.place_id),
            displayName: item.display_name,
            latitude,
            longitude,
            type: typeof item.type === "string" ? item.type : "",
            address
          }
        ];
      });
      await this.cache.set(key, JSON.stringify(results), "EX", env.OSM_SEARCH_CACHE_TTL_SECONDS);
      return results;
    } catch (error) {
      throw new AppError(
        503,
        "LOCATION_SERVICE_UNAVAILABLE",
        "Location search is temporarily unavailable. Please try again shortly.",
        { cause: error instanceof Error ? error.message : "unknown" }
      );
    } finally {
      clearTimeout(timeout);
    }
  }
  async acquirePublicServiceSlot() {
    const lockKey = "nominatim:public-request-slot";
    const deadline = Date.now() + env.NOMINATIM_MIN_REQUEST_INTERVAL_MS * 3;
    while (Date.now() < deadline) {
      const acquired = await this.cache.set(
        lockKey,
        "1",
        "PX",
        env.NOMINATIM_MIN_REQUEST_INTERVAL_MS,
        "NX"
      );
      if (acquired === "OK") return;
      await delay(100);
    }
    throw new AppError(
      429,
      "LOCATION_SEARCH_BUSY",
      "Location search is busy. Please wait a moment and try again."
    );
  }
};

// src/modules/locations/location.routes.ts
var querySchema = import_zod3.z.object({ q: import_zod3.z.string().trim().min(3).max(200) });
function createLocationRouter(authService, service = new LocationService()) {
  const router = (0, import_express3.Router)();
  router.use(createRequireAuth(authService));
  router.get(
    "/search",
    (0, import_express_rate_limit2.rateLimit)({ windowMs: 6e4, limit: 60, standardHeaders: "draft-8", legacyHeaders: false }),
    async (request, response) => {
      const query = querySchema.parse(request.query);
      response.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      response.setHeader("Pragma", "no-cache");
      response.setHeader("Expires", "0");
      response.json({
        results: await service.search(query.q),
        attribution: "Powered by Google Maps / OpenStreetMap"
      });
    }
  );
  return router;
}

// src/modules/searches/search.routes.ts
var import_contracts3 = require("@leadsphere/contracts");
var import_express4 = require("express");
var import_express_rate_limit3 = require("express-rate-limit");
var import_zod4 = require("zod");

// src/modules/searches/search.service.ts
var import_contracts2 = require("@leadsphere/contracts");
var import_mongoose23 = __toESM(require("mongoose"), 1);

// src/infrastructure/queues/queues.ts
var import_config = require("@leadsphere/config");
var import_bullmq = require("bullmq");
var connection = { url: env.REDIS_URL };
var searchQueue = new import_bullmq.Queue(import_config.SEARCH_QUEUE_NAME, {
  connection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 1e3 },
    removeOnComplete: { age: 86400, count: 1e3 },
    removeOnFail: { age: 604800, count: 5e3 }
  }
});
var enrichmentQueue = new import_bullmq.Queue(import_config.ENRICHMENT_QUEUE_NAME, { connection });
var exportQueue = new import_bullmq.Queue(import_config.EXPORT_QUEUE_NAME, { connection });

// src/modules/searches/search-result-query.ts
var import_mongoose22 = __toESM(require("mongoose"), 1);
function escapeRegularExpression(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function buildSearchPlaceQuery(searchId, query) {
  const filter = { searchId };
  if (query.name?.trim()) {
    filter["providerSnapshot.name"] = import_mongoose22.default.trusted({
      $regex: escapeRegularExpression(query.name.trim()),
      $options: "i"
    });
  }
  for (const [field, value] of [
    ["category", query.category],
    ["type", query.type],
    ["scale", query.scale],
    ["address.city", query.city],
    ["address.district", query.district],
    ["address.state", query.state],
    ["address.pincode", query.pincode]
  ]) {
    if (value?.trim())
      filter[`providerSnapshot.${field}`] = import_mongoose22.default.trusted({
        $regex: `^${escapeRegularExpression(value.trim())}$`,
        $options: "i"
      });
  }
  if (query.maxDistanceMeters !== void 0)
    filter.distanceMeters = import_mongoose22.default.trusted({ $lte: query.maxDistanceMeters });
  if (query.minLeadScore !== void 0)
    filter.leadScore = import_mongoose22.default.trusted({ $gte: query.minLeadScore });
  if (query.minDataQuality !== void 0)
    filter["providerSnapshot.dataQuality"] = import_mongoose22.default.trusted({ $gte: query.minDataQuality });
  if (query.contact === "phone")
    filter["providerSnapshot.phone"] = import_mongoose22.default.trusted({ $nin: [null, ""] });
  if (query.contact === "noPhone")
    filter["providerSnapshot.phone"] = import_mongoose22.default.trusted({ $in: [null, ""] });
  if (query.contact === "email")
    filter["providerSnapshot.email"] = import_mongoose22.default.trusted({ $nin: [null, ""] });
  if (query.website === "present")
    filter["providerSnapshot.website"] = import_mongoose22.default.trusted({ $nin: [null, ""] });
  if (query.website === "missing")
    filter["providerSnapshot.website"] = import_mongoose22.default.trusted({ $in: [null, ""] });
  if (query.addressQuality === "full") {
    filter["providerSnapshot.address.city"] = import_mongoose22.default.trusted({ $nin: [null, ""] });
    filter["providerSnapshot.address.state"] = import_mongoose22.default.trusted({ $nin: [null, ""] });
    filter["providerSnapshot.address.pincode"] = import_mongoose22.default.trusted({ $nin: [null, ""] });
  }
  if (query.addressQuality === "partial") {
    filter.$or = [
      { "providerSnapshot.address.city": import_mongoose22.default.trusted({ $in: [null, ""] }) },
      { "providerSnapshot.address.state": import_mongoose22.default.trusted({ $in: [null, ""] }) },
      { "providerSnapshot.address.pincode": import_mongoose22.default.trusted({ $in: [null, ""] }) }
    ];
  }
  const sortField = query.sortBy === "leadScore" ? "leadScore" : query.sortBy === "dataQuality" ? "providerSnapshot.dataQuality" : query.sortBy === "businessName" ? "providerSnapshot.name" : query.sortBy === "category" ? "providerSnapshot.category" : query.sortBy === "type" ? "providerSnapshot.type" : query.sortBy === "scale" ? "providerSnapshot.scale" : query.sortBy === "city" ? "providerSnapshot.address.city" : "distanceMeters";
  return { filter, sort: { [sortField]: query.sortOrder === "desc" ? -1 : 1, _id: 1 } };
}

// src/modules/leads/lead-scoring.service.ts
var configuredLeadScoringRules = {
  hasPhone: env.LEAD_SCORE_HAS_PHONE,
  hasEmail: env.LEAD_SCORE_HAS_EMAIL,
  noWebsite: env.LEAD_SCORE_NO_WEBSITE,
  hasAddress: env.LEAD_SCORE_HAS_ADDRESS,
  withinTwoKilometers: env.LEAD_SCORE_WITHIN_2KM,
  hasOpeningHours: env.LEAD_SCORE_HAS_OPENING_HOURS,
  namedBusiness: env.LEAD_SCORE_NAMED_BUSINESS,
  hasContact: env.LEAD_SCORE_HAS_CONTACT
};
function calculateLeadScore(business, rules = configuredLeadScoringRules) {
  let score = 0;
  if (business.phone) score += rules.hasPhone;
  if (business.email) score += rules.hasEmail;
  if (!business.website) score += rules.noWebsite;
  if (business.address.fullAddress) score += rules.hasAddress;
  if (business.distanceMeters <= 2e3) score += rules.withinTwoKilometers;
  if (business.openingHours) score += rules.hasOpeningHours;
  if (business.name && business.name !== "Unnamed business") score += rules.namedBusiness;
  if (business.phone || business.email || business.website) score += rules.hasContact;
  return Math.min(100, score);
}
function calculateBusinessScale(params) {
  const emp = params.employeeCount ?? 0;
  const branches = params.branchCount ?? 1;
  const reviews = params.reviewCount ?? 0;
  if (emp >= 250 || branches >= 20 || reviews >= 500) {
    return "Large";
  }
  if (emp >= 50 || branches >= 5 || reviews >= 150) {
    return "Medium";
  }
  if (emp >= 10 || branches >= 2 || reviews >= 30) {
    return "Small";
  }
  return "Micro";
}

// src/modules/providers/osm/distance.ts
var EARTH_RADIUS_METERS = 6371e3;
function radians(degrees) {
  return degrees * Math.PI / 180;
}
function haversineDistanceMeters(from, to) {
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const fromLatitude = radians(from.latitude);
  const toLatitude = radians(to.latitude);
  const value = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return Math.round(EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value)));
}

// src/modules/providers/osm/osm-category-mapping.ts
var OSM_CATEGORY_MAPPING = {
  restaurant: { key: "amenity", value: "restaurant", label: "Restaurant" },
  cafe: { key: "amenity", value: "cafe", label: "Cafe" },
  fast_food: { key: "amenity", value: "fast_food", label: "Fast food" },
  hotel: { key: "tourism", value: "hotel", label: "Hotel" },
  hospital: { key: "amenity", value: "hospital", label: "Hospital" },
  clinic: { key: "amenity", value: "clinic", label: "Clinic" },
  pharmacy: { key: "amenity", value: "pharmacy", label: "Pharmacy" },
  dentist: { key: "amenity", value: "dentist", label: "Dentist" },
  doctor: { key: "amenity", value: "doctors", label: "Doctor" },
  school: { key: "amenity", value: "school", label: "School" },
  college: { key: "amenity", value: "college", label: "College" },
  bank: { key: "amenity", value: "bank", label: "Bank" },
  atm: { key: "amenity", value: "atm", label: "ATM" },
  fuel: { key: "amenity", value: "fuel", label: "Fuel station" },
  gym: { key: "leisure", value: "fitness_centre", label: "Gym" },
  supermarket: { key: "shop", value: "supermarket", label: "Supermarket" },
  bakery: { key: "shop", value: "bakery", label: "Bakery" },
  clothing: { key: "shop", value: "clothes", label: "Clothing store" },
  electronics: { key: "shop", value: "electronics", label: "Electronics store" },
  mobile_phone: { key: "shop", value: "mobile_phone", label: "Mobile phone store" },
  jewelry: { key: "shop", value: "jewelry", label: "Jewelry store" },
  beauty: { key: "shop", value: "beauty", label: "Beauty store" },
  salon: { key: "shop", value: "hairdresser", label: "Hair salon" },
  furniture: { key: "shop", value: "furniture", label: "Furniture store" },
  hardware: { key: "shop", value: "hardware", label: "Hardware store" },
  car_repair: { key: "shop", value: "car_repair", label: "Car repair" },
  car_dealer: { key: "shop", value: "car", label: "Car dealer" },
  travel_agency: { key: "shop", value: "travel_agency", label: "Travel agency" },
  real_estate: { key: "office", value: "estate_agent", label: "Real estate agency" },
  lawyer: { key: "office", value: "lawyer", label: "Lawyer" },
  accountant: { key: "office", value: "accountant", label: "Accountant" },
  insurance: { key: "office", value: "insurance", label: "Insurance office" },
  company: { key: "office", value: "company", label: "Company" },
  coworking: { key: "amenity", value: "coworking_space", label: "Coworking space" },
  veterinary: { key: "amenity", value: "veterinary", label: "Veterinary clinic" },
  childcare: { key: "amenity", value: "childcare", label: "Childcare" },
  marketplace: { key: "amenity", value: "marketplace", label: "Marketplace" }
};
function getOsmCategory(category) {
  return OSM_CATEGORY_MAPPING[category];
}
function getLeadSphereCategory(category) {
  if (["restaurant", "cafe", "fast_food", "hotel", "bakery", "travel_agency"].includes(category))
    return "Food & Hospitality";
  if (["hospital", "clinic", "pharmacy", "dentist", "doctor", "veterinary"].includes(category))
    return "Healthcare";
  if ([
    "supermarket",
    "clothing",
    "electronics",
    "mobile_phone",
    "jewelry",
    "beauty",
    "salon",
    "furniture",
    "hardware",
    "car_dealer",
    "marketplace"
  ].includes(category))
    return "Retail & Shopping";
  if (["lawyer", "accountant", "insurance", "real_estate", "company", "coworking"].includes(category))
    return "Professional Services";
  if (["school", "college", "childcare"].includes(category)) return "Education";
  if (["car_repair", "fuel"].includes(category)) return "Automotive";
  if (["bank", "atm"].includes(category)) return "Financial Services";
  if (category === "gym") return "Health & Fitness";
  return "Other";
}

// src/modules/providers/osm/overpass-normalizer.ts
function firstTag(tags, keys) {
  for (const key of keys) {
    const value = tags[key]?.trim();
    if (value) return value;
  }
  return null;
}
function buildOsmAddress(tags) {
  const street = [tags["addr:housenumber"], tags["addr:street"]].map((value) => value?.trim()).filter(Boolean).join(" ");
  const locality = firstTag(tags, ["addr:neighbourhood", "addr:suburb", "addr:place"]);
  const city = firstTag(tags, ["addr:city", "addr:town", "addr:village"]);
  const district = firstTag(tags, ["addr:district"]);
  const state = firstTag(tags, ["addr:state"]);
  const pincode = firstTag(tags, ["addr:postcode"]);
  const country = firstTag(tags, ["addr:country"]);
  const parts = [street || null, locality, city, district, state, pincode, country].filter((value) => Boolean(value)).filter((value, index, values) => values.indexOf(value) === index);
  return {
    fullAddress: parts.length ? parts.join(", ") : null,
    locality,
    city,
    district,
    state,
    pincode,
    country
  };
}
function calculateDataQuality(business) {
  const fields = [
    business.name.length > 0 && !business.name.startsWith("Unnamed "),
    Boolean(business.phone),
    Boolean(business.email),
    Boolean(business.website),
    Boolean(business.address.fullAddress),
    Number.isFinite(business.latitude) && Number.isFinite(business.longitude),
    Boolean(business.category),
    Boolean(business.type),
    Boolean(business.openingHours)
  ];
  return Math.round(fields.filter(Boolean).length / fields.length * 100);
}
function calculateOsmLeadScore(business) {
  return calculateLeadScore(business);
}
function normalizeOverpassElement(element, center, typeKey, typeMapping, scale = "Unknown") {
  const latitude = element.type === "node" ? element.lat : element.center?.lat;
  const longitude = element.type === "node" ? element.lon : element.center?.lon;
  if (latitude === void 0 || longitude === void 0) return null;
  const tags = element.tags ?? {};
  const providerId = `${element.type}/${element.id}`;
  const mobile = firstTag(tags, ["mobile", "contact:mobile"]);
  const directPhone = firstTag(tags, ["phone", "contact:phone"]);
  const address = buildOsmAddress(tags);
  const type = typeMapping.label;
  const emp = parseInt(tags["employees"] || tags["staff"] || "0", 10) || 0;
  const computedScale = scale !== "Unknown" && scale !== "Any Scale" ? scale : calculateBusinessScale({ employeeCount: emp, branchCount: 1, reviewCount: 0 });
  const normalized = {
    id: `openstreetmap:${element.type}:${element.id}`,
    provider: "OPENSTREETMAP",
    providerId,
    osmType: element.type,
    osmId: element.id,
    name: firstTag(tags, ["name", "brand", "operator"]) ?? `Unnamed ${type}`,
    category: getLeadSphereCategory(typeKey),
    type,
    scale: computedScale,
    reviewCount: 0,
    rating: 0,
    employeeCount: emp,
    branchCount: 1,
    phone: directPhone ?? mobile,
    mobile,
    website: firstTag(tags, ["website", "contact:website", "url"]),
    email: firstTag(tags, ["email", "contact:email"]),
    openingHours: firstTag(tags, ["opening_hours"]),
    address,
    latitude,
    longitude,
    distanceMeters: haversineDistanceMeters(center, { latitude, longitude }),
    dataQuality: 0,
    crmStatus: "NEW",
    notes: "",
    tags: [],
    source: "OpenStreetMap",
    searchLocation: "",
    searchRadiusMeters: 0,
    searchDate: "1970-01-01T00:00:00.000Z"
  };
  const withQuality = { ...normalized, dataQuality: calculateDataQuality(normalized) };
  return { ...withQuality, leadScore: calculateOsmLeadScore(withQuality) };
}

// src/modules/searches/search.service.ts
function humanizeType(value) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function resolveSearchCategory(category, businessType) {
  const inferred = getLeadSphereCategory(businessType ?? "");
  return !category || category === "Other" && inferred !== "Other" ? inferred : category;
}
var SearchService = class {
  async create(userId, input) {
    const search = await SearchModel.create({
      userId,
      locationName: input.location.formattedAddress,
      locationPlaceId: input.location.placeId,
      locationProvider: env.BUSINESS_DATA_PROVIDER === "google" ? "GOOGLE" : "OPENSTREETMAP",
      center: { type: "Point", coordinates: [input.location.longitude, input.location.latitude] },
      radiusMeters: input.radiusMeters,
      businessType: input.businessType,
      category: input.category,
      scale: input.scale,
      keyword: input.keyword,
      status: "QUEUED",
      progressMessage: "Waiting for a search worker"
    });
    const searchId = search._id.toString();
    try {
      await searchQueue.add("search-nearby", { searchId }, { jobId: searchId });
    } catch (error) {
      await SearchModel.findByIdAndUpdate(searchId, {
        status: "FAILED",
        errorCode: "QUEUE_UNAVAILABLE"
      }).exec();
      throw new AppError(503, "QUEUE_UNAVAILABLE", "The search queue is temporarily unavailable.", {
        cause: error instanceof Error ? error.message : "unknown"
      });
    }
    return { id: searchId, status: "QUEUED" };
  }
  async get(userId, id, query) {
    if (!import_mongoose23.Types.ObjectId.isValid(id))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const user = await UserModel.findById(userId).lean().exec();
    const search = user?.role === "ADMIN" ? await SearchModel.findById(id).lean().exec() : await SearchModel.findOne({ _id: id, userId }).lean().exec();
    if (!search) throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const { filter, sort } = buildSearchPlaceQuery(id, query);
    const resolvedCategory = resolveSearchCategory(search.category, search.businessType);
    const resolvedType = humanizeType(search.businessType ?? "Business");
    const resolvedScale = search.scale ?? "Unknown";
    if (query.category === resolvedCategory) delete filter["providerSnapshot.category"];
    if (query.type === resolvedType) delete filter["providerSnapshot.type"];
    const targetScale = query.scale || resolvedScale;
    if (targetScale && targetScale !== "Any Scale" && targetScale !== "Unknown") {
      filter["providerSnapshot.scale"] = targetScale;
    } else {
      delete filter["providerSnapshot.scale"];
    }
    if (query.crmStatus && query.crmStatus !== "all") {
      const matchingLeads = await SavedLeadModel.find({
        ...user?.role === "ADMIN" ? {} : { userId },
        sourceSearchId: id,
        status: query.crmStatus
      }).select("provider providerPlaceId").lean().exec();
      filter.providerPlaceId = import_mongoose23.default.trusted({
        $in: matchingLeads.map((lead) => lead.providerPlaceId)
      });
    }
    const fullAddressCondition = {
      "providerSnapshot.address.city": import_mongoose23.default.trusted({ $nin: [null, ""] }),
      "providerSnapshot.address.state": import_mongoose23.default.trusted({ $nin: [null, ""] }),
      "providerSnapshot.address.pincode": import_mongoose23.default.trusted({ $nin: [null, ""] })
    };
    const [documents, total, withPhone, withWebsite, withEmail, withFullAddress, savedLeads] = await Promise.all([
      SearchPlaceModel.find(filter).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).lean().exec(),
      SearchPlaceModel.countDocuments(filter).exec(),
      SearchPlaceModel.countDocuments({
        $and: [filter, { "providerSnapshot.phone": import_mongoose23.default.trusted({ $nin: [null, ""] }) }]
      }).exec(),
      SearchPlaceModel.countDocuments({
        $and: [filter, { "providerSnapshot.website": import_mongoose23.default.trusted({ $nin: [null, ""] }) }]
      }).exec(),
      SearchPlaceModel.countDocuments({
        $and: [filter, { "providerSnapshot.email": import_mongoose23.default.trusted({ $nin: [null, ""] }) }]
      }).exec(),
      SearchPlaceModel.countDocuments({
        $and: [filter, fullAddressCondition]
      }).exec(),
      SavedLeadModel.countDocuments({
        ...user?.role === "ADMIN" ? {} : { userId },
        sourceSearchId: id
      }).exec()
    ]);
    const identities = documents.map((document) => ({
      provider: document.provider,
      providerPlaceId: document.providerPlaceId
    }));
    const leads = identities.length ? await SavedLeadModel.find({
      ...user?.role === "ADMIN" ? {} : { userId },
      $or: identities
    }).lean().exec() : [];
    const leadIds = leads.map((lead) => lead._id);
    const [notes, tags] = leadIds.length ? await Promise.all([
      LeadNoteModel.find({
        savedLeadId: import_mongoose23.default.trusted({ $in: leadIds })
      }).sort({ createdAt: -1 }).lean().exec(),
      LeadTagModel.find({
        savedLeadId: import_mongoose23.default.trusted({ $in: leadIds })
      }).lean().exec()
    ]) : [[], []];
    const leadsByIdentity = new Map(
      leads.map((lead) => [`${lead.provider}:${lead.providerPlaceId}`, lead])
    );
    const places = documents.map((document) => {
      const parsed = import_contracts2.businessResultSchema.parse({
        ...document.providerSnapshot,
        distanceMeters: document.distanceMeters,
        leadScore: document.leadScore
      });
      const lead = leadsByIdentity.get(`${document.provider}:${document.providerPlaceId}`);
      return import_contracts2.businessResultSchema.parse({
        ...parsed,
        category: resolvedCategory ?? parsed.category,
        type: parsed.type === "Business" ? humanizeType(search.businessType ?? "Business") : parsed.type,
        scale: parsed.scale && parsed.scale !== "Unknown" && parsed.scale !== "Any Scale" ? parsed.scale : resolvedScale !== "Any Scale" ? resolvedScale : "Unknown",
        dataQuality: calculateDataQuality(parsed),
        crmStatus: lead?.status ?? "NEW",
        notes: lead ? notes.filter((note) => note.savedLeadId.toString() === lead._id.toString()).map((note) => note.body).join("\n") : "",
        tags: lead ? tags.filter((tag) => tag.savedLeadId.toString() === lead._id.toString()).map((tag) => tag.name) : [],
        searchLocation: search.locationName,
        searchRadiusMeters: search.radiusMeters,
        searchDate: search.createdAt.toISOString()
      });
    });
    return {
      id: search._id.toString(),
      status: search.status,
      locationName: search.locationName,
      latitude: search.center.coordinates[1] ?? 0,
      longitude: search.center.coordinates[0] ?? 0,
      radiusMeters: search.radiusMeters,
      businessType: search.businessType ?? "",
      category: resolvedCategory,
      scale: resolvedScale,
      keyword: search.keyword ?? "",
      progressPercent: search.progressPercent,
      progressMessage: search.progressMessage ?? "",
      summary: {
        discovered: search.placesDiscovered,
        duplicatesRemoved: search.duplicatesRemoved,
        withinRadius: total,
        withPhone,
        withWebsite,
        withoutWebsite: Math.max(0, total - withWebsite),
        withEmail,
        withFullAddress,
        savedLeads
      },
      places,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.ceil(total / query.limit)
      },
      ...search.errorCode ? { errorCode: search.errorCode } : {}
    };
  }
  async list(userId) {
    const user = await UserModel.findById(userId).lean().exec();
    const searches = await (user?.role === "ADMIN" ? SearchModel.find({}) : SearchModel.find({ userId })).sort({ createdAt: -1 }).limit(50).lean().exec();
    return searches.map((search) => ({
      id: search._id.toString(),
      locationName: search.locationName,
      businessType: search.businessType ?? "",
      category: resolveSearchCategory(search.category, search.businessType),
      scale: search.scale ?? "Unknown",
      status: search.status,
      createdAt: search.createdAt
    }));
  }
  async getProgress(userId, id) {
    if (!import_mongoose23.Types.ObjectId.isValid(id))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const user = await UserModel.findById(userId).lean().exec();
    const search = await (user?.role === "ADMIN" ? SearchModel.findById(id) : SearchModel.findOne({ _id: id, userId })).select(
      "status progressPercent progressMessage placesDiscovered duplicatesRemoved withinRadius requestCount errorCode"
    ).lean().exec();
    if (!search) throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    return import_contracts2.searchProgressEventSchema.parse({
      searchId: id,
      status: search.status,
      progressPercent: search.progressPercent,
      progressMessage: search.progressMessage ?? "",
      discovered: search.placesDiscovered,
      duplicatesRemoved: search.duplicatesRemoved,
      withinRadius: search.withinRadius,
      requestCount: search.requestCount,
      ...search.errorCode ? { errorCode: search.errorCode } : {}
    });
  }
  async cancel(userId, id) {
    const search = await SearchModel.findOneAndUpdate(
      {
        _id: id,
        userId,
        status: import_mongoose23.default.trusted({ $nin: ["COMPLETED", "PARTIAL", "FAILED", "CANCELLED"] })
      },
      { $set: { cancelRequestedAt: /* @__PURE__ */ new Date(), progressMessage: "Cancellation requested" } }
    ).exec();
    if (!search) throw new AppError(404, "RESOURCE_NOT_FOUND", "Active search not found.");
    const job = await searchQueue.getJob(id);
    if (!job) return;
    const state = await job.getState();
    if (state === "waiting" || state === "delayed") {
      try {
        await job.remove();
        await SearchModel.findOneAndUpdate(
          { _id: id, userId, status: "QUEUED" },
          {
            $set: {
              status: "CANCELLED",
              progressPercent: 100,
              progressMessage: "Search cancelled before processing started",
              completedAt: /* @__PURE__ */ new Date()
            }
          }
        ).exec();
      } catch {
      }
    }
  }
};

// src/modules/searches/search.routes.ts
var terminalStatuses = /* @__PURE__ */ new Set(["COMPLETED", "PARTIAL", "FAILED", "CANCELLED"]);
var identifierSchema = import_zod4.z.string().min(1).max(100);
var paginationSchema = import_zod4.z.object({
  page: import_zod4.z.coerce.number().int().min(1).default(1),
  limit: import_zod4.z.coerce.number().int().min(1).max(100).default(25),
  name: import_zod4.z.string().trim().max(200).optional(),
  category: import_zod4.z.string().trim().max(120).optional(),
  type: import_zod4.z.string().trim().max(120).optional(),
  scale: import_zod4.z.string().trim().max(40).optional(),
  city: import_zod4.z.string().trim().max(120).optional(),
  district: import_zod4.z.string().trim().max(120).optional(),
  state: import_zod4.z.string().trim().max(120).optional(),
  pincode: import_zod4.z.string().trim().max(20).optional(),
  maxDistanceMeters: import_zod4.z.coerce.number().int().min(100).max(1e4).optional(),
  minLeadScore: import_zod4.z.coerce.number().int().min(0).max(100).optional(),
  minDataQuality: import_zod4.z.coerce.number().int().min(0).max(100).optional(),
  contact: import_zod4.z.enum(["all", "phone", "noPhone", "email"]).default("all"),
  website: import_zod4.z.enum(["all", "present", "missing"]).default("all"),
  addressQuality: import_zod4.z.enum(["all", "full", "partial"]).default("all"),
  crmStatus: import_zod4.z.enum(["all", "NEW", "CONTACTED", "INTERESTED", "FOLLOW_UP", "PROPOSAL", "WON", "LOST"]).default("all"),
  sortBy: import_zod4.z.enum([
    "distance",
    "leadScore",
    "dataQuality",
    "businessName",
    "category",
    "type",
    "scale",
    "city"
  ]).default("distance"),
  sortOrder: import_zod4.z.enum(["asc", "desc"]).default("asc")
});
function createSearchRouter(authService, service = new SearchService()) {
  const router = (0, import_express4.Router)();
  router.use(createRequireAuth(authService));
  router.post(
    "/",
    (0, import_express_rate_limit3.rateLimit)({ windowMs: 6e4, limit: 10, standardHeaders: "draft-8", legacyHeaders: false }),
    requireCsrf,
    validateBody(import_contracts3.createSearchRequestSchema),
    async (request, response) => {
      response.status(202).json(
        await service.create(
          request.authUser.id,
          import_contracts3.createSearchRequestSchema.parse(request.validatedBody)
        )
      );
    }
  );
  router.get(
    "/",
    async (request, response) => response.json({ searches: await service.list(request.authUser.id) })
  );
  router.get("/:id/events", async (request, response) => {
    const id = identifierSchema.parse(request.params.id);
    const userId = request.authUser.id;
    const initial = await service.getProgress(userId, id);
    response.status(200);
    response.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    response.flushHeaders();
    let closed = false;
    let polling = false;
    const send = (event) => {
      response.write(`event: progress
data: ${JSON.stringify(event)}

`);
      if (terminalStatuses.has(event.status)) {
        closed = true;
        clearInterval(interval);
        response.end();
      }
    };
    const interval = setInterval(() => {
      if (closed || polling) return;
      polling = true;
      void service.getProgress(userId, id).then(send).catch(() => {
        closed = true;
        clearInterval(interval);
        response.end();
      }).finally(() => {
        polling = false;
      });
    }, 750);
    request.on("close", () => {
      closed = true;
      clearInterval(interval);
    });
    send(initial);
  });
  router.get("/:id", async (request, response) => {
    const id = identifierSchema.parse(request.params.id);
    const pagination = paginationSchema.parse(request.query);
    response.json(await service.get(request.authUser.id, id, pagination));
  });
  router.post("/:id/cancel", requireCsrf, async (request, response) => {
    await service.cancel(request.authUser.id, identifierSchema.parse(request.params.id));
    response.status(202).json({ status: "CANCELLATION_REQUESTED" });
  });
  return router;
}

// src/modules/leads/lead.routes.ts
var import_contracts5 = require("@leadsphere/contracts");
var import_express5 = require("express");
var import_zod5 = require("zod");

// src/modules/leads/lead.service.ts
var import_contracts4 = require("@leadsphere/contracts");
var import_mongoose28 = __toESM(require("mongoose"), 1);

// src/modules/leads/duplicate-detection.service.ts
function normalizeBusinessName(name) {
  return name.toLowerCase().replace(/[^\w\s]/g, "").replace(/\s+/g, " ").trim();
}
function normalizePhoneNumber(phone) {
  if (!phone) return "";
  const digits = phone.replace(/[^\d+]/g, "").trim();
  return digits;
}
function normalizeCityName(city) {
  if (!city) return "";
  return city.toLowerCase().trim();
}
function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
var DuplicateDetectionService = class {
  async checkDuplicates(input) {
    const rawName = input.businessName.trim();
    const normalizedName = normalizeBusinessName(rawName);
    const normalizedPhone = normalizePhoneNumber(input.phoneNumber);
    const normalizedCity = normalizeCityName(input.city);
    const hasCoords = typeof input.latitude === "number" && typeof input.longitude === "number";
    if (!normalizedName) {
      return { hasDuplicate: false, matches: [] };
    }
    const orConditions = [
      { "businessSnapshot.name": { $regex: new RegExp(`^${escapeRegex(rawName)}$`, "i") } }
    ];
    if (normalizedPhone && normalizedPhone.length >= 7) {
      const phoneDigits = normalizedPhone.slice(-10);
      orConditions.push({
        $or: [
          { "businessSnapshot.phone": { $regex: new RegExp(escapeRegex(phoneDigits)) } },
          { "businessSnapshot.mobile": { $regex: new RegExp(escapeRegex(phoneDigits)) } }
        ]
      });
    }
    if (hasCoords) {
      const lat = input.latitude;
      const lon = input.longitude;
      orConditions.push({
        "businessSnapshot.latitude": { $gte: lat - 2e-3, $lte: lat + 2e-3 },
        "businessSnapshot.longitude": { $gte: lon - 2e-3, $lte: lon + 2e-3 }
      });
    }
    const candidateDocs = await SavedLeadModel.find({ $or: orConditions }).limit(20).lean().exec();
    const matches = [];
    for (const doc of candidateDocs) {
      const snap = doc.businessSnapshot ?? {};
      const existingName = typeof snap.name === "string" ? snap.name : "";
      const existingNormName = normalizeBusinessName(existingName);
      const rawPhone = typeof snap.phone === "string" ? snap.phone : typeof snap.mobile === "string" ? snap.mobile : "";
      const existingPhone = rawPhone;
      const existingNormPhone = normalizePhoneNumber(existingPhone);
      const existingAddressObj = typeof snap.address === "object" && snap.address !== null ? snap.address : {};
      const existingAddress = typeof existingAddressObj.fullAddress === "string" ? existingAddressObj.fullAddress : typeof snap.address === "string" ? snap.address : "";
      const existingCity = typeof existingAddressObj.city === "string" ? existingAddressObj.city : "";
      const existingNormCity = normalizeCityName(existingCity);
      const existingLat = typeof snap.latitude === "number" ? snap.latitude : null;
      const existingLon = typeof snap.longitude === "number" ? snap.longitude : null;
      let matchReason = "";
      let similarityScore = 0;
      let distanceMeters = null;
      if (hasCoords && existingLat !== null && existingLon !== null) {
        distanceMeters = calculateDistanceMeters(
          input.latitude,
          input.longitude,
          existingLat,
          existingLon
        );
      }
      const isExactName = normalizedName === existingNormName;
      const isPhoneMatch = Boolean(
        normalizedPhone && existingNormPhone && normalizedPhone.length >= 7 && (normalizedPhone.includes(existingNormPhone) || existingNormPhone.includes(normalizedPhone))
      );
      const isCityMatch = Boolean(
        normalizedCity && existingNormCity && normalizedCity === existingNormCity
      );
      const isCloseDistance = distanceMeters !== null && distanceMeters <= 100;
      if (isExactName && isPhoneMatch) {
        matchReason = "Exact business name and matching phone number";
        similarityScore = 98;
      } else if (isPhoneMatch && isCityMatch) {
        matchReason = "Matching phone number in the same city";
        similarityScore = 90;
      } else if (isExactName && isCityMatch) {
        matchReason = "Identical business name in the same city";
        similarityScore = 85;
      } else if (isExactName && isCloseDistance) {
        matchReason = `Identical business name within ${distanceMeters}m`;
        similarityScore = 92;
      } else if (isExactName) {
        matchReason = "Identical business name";
        similarityScore = 75;
      } else if (isCloseDistance) {
        matchReason = `Nearby business located within ${distanceMeters}m`;
        similarityScore = 70;
      }
      if (similarityScore >= 70) {
        matches.push({
          id: doc._id.toString(),
          businessName: existingName || rawName,
          phone: existingPhone || null,
          address: existingAddress || null,
          city: existingCity || null,
          distanceMeters,
          matchReason,
          similarityScore,
          status: doc.status,
          assignedToName: typeof doc.assignedPerson === "string" ? doc.assignedPerson : null,
          createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
    matches.sort((a, b) => b.similarityScore - a.similarityScore);
    return {
      hasDuplicate: matches.length > 0,
      matches
    };
  }
};
function escapeRegex(text) {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

// src/modules/leads/lead-activity.model.ts
var import_mongoose24 = require("mongoose");
var leadActivityTypes = [
  "ASSIGNED",
  "REASSIGNED",
  "CALL",
  "EMAIL",
  "WHATSAPP",
  "MEETING",
  "VISIT",
  "FOLLOW_UP",
  "NOTE",
  "STATUS_CHANGED",
  "STAGE_CHANGED",
  "PRIORITY_CHANGED",
  "PROPOSAL_SENT",
  "NEGOTIATION_UPDATED",
  "WON",
  "LOST",
  "ADMIN_NOTE"
];
var leadActivitySchema = new import_mongoose24.Schema(
  {
    leadId: { type: import_mongoose24.Schema.Types.ObjectId, ref: "SavedLead", required: true },
    userId: { type: import_mongoose24.Schema.Types.ObjectId, ref: "User", required: true },
    activityType: {
      type: String,
      required: true,
      enum: leadActivityTypes
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: "", maxlength: 1e4 },
    outcome: { type: String, trim: true, maxlength: 200 },
    oldValue: { type: String, trim: true, maxlength: 500 },
    newValue: { type: String, trim: true, maxlength: 500 },
    occurredAt: { type: Date, required: true, default: Date.now },
    location: { type: String, trim: true, maxlength: 200 },
    metadata: { type: import_mongoose24.Schema.Types.Mixed }
  },
  { timestamps: true, versionKey: false }
);
leadActivitySchema.index({ leadId: 1 });
leadActivitySchema.index({ userId: 1 });
leadActivitySchema.index({ activityType: 1 });
leadActivitySchema.index({ occurredAt: -1 });
leadActivitySchema.index({ leadId: 1, occurredAt: -1 });
leadActivitySchema.index({ userId: 1, occurredAt: -1 });
var LeadActivityModel = (0, import_mongoose24.model)("LeadActivity", leadActivitySchema);

// src/modules/leads/lead-assignment.model.ts
var import_mongoose25 = require("mongoose");
var leadAssignmentStatuses = ["ACTIVE", "REASSIGNED", "COMPLETED", "CANCELLED"];
var leadAssignmentTypes = ["DIRECT", "AUTOMATIC", "REASSIGNMENT"];
var leadAssignmentSchema = new import_mongoose25.Schema(
  {
    leadId: { type: import_mongoose25.Schema.Types.ObjectId, ref: "SavedLead", required: true },
    assignedToUserId: { type: import_mongoose25.Schema.Types.ObjectId, ref: "User", required: true },
    assignedByUserId: { type: import_mongoose25.Schema.Types.ObjectId, ref: "User", required: true },
    assignmentType: {
      type: String,
      required: true,
      enum: leadAssignmentTypes,
      default: "DIRECT"
    },
    reason: { type: String, trim: true, maxlength: 500 },
    note: { type: String, trim: true, maxlength: 1e3 },
    assignedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date },
    status: {
      type: String,
      required: true,
      enum: leadAssignmentStatuses,
      default: "ACTIVE"
    }
  },
  { timestamps: true, versionKey: false }
);
leadAssignmentSchema.index({ leadId: 1 });
leadAssignmentSchema.index({ assignedToUserId: 1 });
leadAssignmentSchema.index({ assignedByUserId: 1 });
leadAssignmentSchema.index({ status: 1 });
leadAssignmentSchema.index({ leadId: 1, status: 1 });
leadAssignmentSchema.index({ assignedToUserId: 1, status: 1 });
var LeadAssignmentModel = (0, import_mongoose25.model)("LeadAssignment", leadAssignmentSchema);

// src/modules/leads/lead-follow-up.model.ts
var import_mongoose26 = require("mongoose");
var leadFollowUpStatuses = ["PENDING", "COMPLETED", "CANCELLED", "OVERDUE"];
var leadFollowUpPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL", "URGENT"];
var leadFollowUpSchema = new import_mongoose26.Schema(
  {
    leadId: { type: import_mongoose26.Schema.Types.ObjectId, ref: "SavedLead", required: true },
    assignedToUserId: { type: import_mongoose26.Schema.Types.ObjectId, ref: "User", required: true },
    dueAt: { type: Date, required: true },
    priority: {
      type: String,
      required: true,
      enum: leadFollowUpPriorities,
      default: "MEDIUM"
    },
    status: {
      type: String,
      required: true,
      enum: leadFollowUpStatuses,
      default: "PENDING"
    },
    reason: { type: String, trim: true, default: "", maxlength: 500 },
    sourceActivityId: { type: import_mongoose26.Schema.Types.ObjectId, ref: "LeadActivity" },
    completedAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);
leadFollowUpSchema.index({ leadId: 1 });
leadFollowUpSchema.index({ assignedToUserId: 1 });
leadFollowUpSchema.index({ status: 1 });
leadFollowUpSchema.index({ dueAt: 1 });
leadFollowUpSchema.index({ assignedToUserId: 1, status: 1, dueAt: 1 });
var LeadFollowUpModel = (0, import_mongoose26.model)("LeadFollowUp", leadFollowUpSchema);

// src/modules/leads/lead-visit.model.ts
var import_mongoose27 = require("mongoose");
var leadVisitOutcomes = [
  "SUCCESSFUL",
  "FOLLOW_UP_REQUIRED",
  "NO_RESPONSE",
  "NOT_INTERESTED",
  "PROPOSAL_REQUESTED",
  "MEETING_REQUIRED",
  "CLOSED_WON",
  "CLOSED_LOST"
];
var leadVisitSchema = new import_mongoose27.Schema(
  {
    leadId: { type: import_mongoose27.Schema.Types.ObjectId, ref: "SavedLead", required: true },
    executiveUserId: { type: import_mongoose27.Schema.Types.ObjectId, ref: "User", required: true },
    visitDate: { type: String, required: true, trim: true },
    checkInAt: { type: Date },
    checkOutAt: { type: Date },
    visitType: { type: String, required: true, default: "IN_PERSON", trim: true },
    address: { type: String, trim: true, maxlength: 500 },
    latitude: { type: Number },
    longitude: { type: Number },
    contactPerson: { type: String, trim: true, maxlength: 120 },
    purpose: { type: String, required: true, trim: true, maxlength: 500, default: "Client Visit" },
    outcome: {
      type: String,
      required: true,
      enum: leadVisitOutcomes,
      default: "FOLLOW_UP_REQUIRED"
    },
    notes: { type: String, trim: true, default: "", maxlength: 1e4 },
    nextAction: { type: String, trim: true, maxlength: 500 },
    nextFollowUpAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);
leadVisitSchema.index({ leadId: 1 });
leadVisitSchema.index({ executiveUserId: 1 });
leadVisitSchema.index({ visitDate: -1 });
leadVisitSchema.index({ outcome: 1 });
leadVisitSchema.index({ leadId: 1, visitDate: -1 });
leadVisitSchema.index({ executiveUserId: 1, visitDate: -1 });
var LeadVisitModel = (0, import_mongoose27.model)("LeadVisit", leadVisitSchema);

// src/modules/leads/lead.service.ts
var LeadService = class {
  duplicateService = new DuplicateDetectionService();
  async checkDuplicates(input) {
    return this.duplicateService.checkDuplicates(input);
  }
  async createManual(userId, role, input) {
    const creator = await UserModel.findById(userId).lean().exec();
    if (!creator) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");
    const placeObjectId = new import_mongoose28.Types.ObjectId();
    const providerPlaceId = `manual_${placeObjectId.toString()}`;
    const businessSnapshot = {
      id: `place_${providerPlaceId}`,
      provider: "MANUAL",
      providerId: providerPlaceId,
      name: input.businessName,
      category: input.category || "Other",
      type: input.type || "Business",
      scale: calculateBusinessScale({ employeeCount: 0, branchCount: 1, reviewCount: 0 }),
      phone: input.phoneNumber || input.mobile || null,
      mobile: input.mobile || null,
      website: input.website || null,
      email: input.email || null,
      openingHours: null,
      address: {
        fullAddress: input.fullAddress || `${input.city}${input.state ? `, ${input.state}` : ""}`,
        locality: input.locality || null,
        city: input.city,
        district: input.district || null,
        state: input.state || null,
        pincode: input.pincode || null,
        country: input.country || "India"
      },
      latitude: input.latitude,
      longitude: input.longitude,
      distanceMeters: 0,
      leadScore: 60,
      dataQuality: 85,
      crmStatus: input.status || "NEW",
      notes: input.notes || "",
      tags: [],
      source: input.source || "manual",
      searchLocation: input.city,
      searchRadiusMeters: 0,
      searchDate: (/* @__PURE__ */ new Date()).toISOString()
    };
    let assignedToUserId = null;
    let assignedPerson = null;
    let assignedManagerId = null;
    if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") {
      assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
      assignedPerson = creator.displayName;
      if (creator.managerId) {
        assignedManagerId = new import_mongoose28.Types.ObjectId(creator.managerId.toString());
      }
    } else if (role === "LEAD_EXECUTIVE_MANAGER") {
      assignedManagerId = new import_mongoose28.Types.ObjectId(userId);
      if (input.assignedToUserId && import_mongoose28.Types.ObjectId.isValid(input.assignedToUserId)) {
        const subExec = await UserModel.findOne({
          _id: input.assignedToUserId,
          managerId: new import_mongoose28.Types.ObjectId(userId),
          status: "ACTIVE"
        }).lean().exec();
        if (subExec) {
          assignedToUserId = new import_mongoose28.Types.ObjectId(subExec._id.toString());
          assignedPerson = subExec.displayName;
        } else {
          assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
          assignedPerson = creator.displayName;
        }
      } else {
        assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
        assignedPerson = creator.displayName;
      }
    } else if (role === "ADMIN") {
      if (input.assignedToUserId && import_mongoose28.Types.ObjectId.isValid(input.assignedToUserId)) {
        const target = await UserModel.findById(input.assignedToUserId).lean().exec();
        if (target) {
          assignedToUserId = new import_mongoose28.Types.ObjectId(target._id.toString());
          assignedPerson = target.displayName;
          if (target.role === "LEAD_EXECUTIVE_MANAGER") {
            assignedManagerId = new import_mongoose28.Types.ObjectId(target._id.toString());
          } else if (target.managerId) {
            assignedManagerId = new import_mongoose28.Types.ObjectId(target.managerId.toString());
          }
        }
      }
      if (input.assignedManagerId && import_mongoose28.Types.ObjectId.isValid(input.assignedManagerId)) {
        assignedManagerId = new import_mongoose28.Types.ObjectId(input.assignedManagerId);
      }
    }
    const doc = await SavedLeadModel.create({
      userId: new import_mongoose28.Types.ObjectId(userId),
      provider: "MANUAL",
      providerPlaceId,
      businessSnapshot,
      source: input.source || "manual",
      locationSource: input.locationSource || "manual_pin",
      status: input.status || "NEW",
      stage: input.stage || "NEW",
      priority: input.priority || "MEDIUM",
      estimatedValue: input.estimatedValue ?? null,
      assignedPerson,
      assignedToUserId,
      assignedManagerId,
      assignedByUserId: new import_mongoose28.Types.ObjectId(userId),
      assignedAt: /* @__PURE__ */ new Date(),
      lastActivityAt: /* @__PURE__ */ new Date()
    });
    if (input.notes?.trim()) {
      await LeadNoteModel.create({
        savedLeadId: doc._id.toString(),
        userId,
        body: input.notes.trim()
      });
    }
    await LeadActivityModel.create({
      leadId: doc._id.toString(),
      userId,
      activityType: "ASSIGNED",
      title: `Manual lead captured: ${input.businessName}`,
      description: `Captured via ${input.locationSource || "manual pin"} by ${creator.displayName} (${role})`,
      occurredAt: /* @__PURE__ */ new Date()
    });
    return this.get(userId, role, doc._id.toString());
  }
  async create(userId, input) {
    if (!import_mongoose28.Types.ObjectId.isValid(input.searchId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const user = await UserModel.findById(userId).lean().exec();
    const ownsSearch = user?.role === "ADMIN" || user?.role === "LEAD_EXECUTIVE_MANAGER" ? await SearchModel.exists({ _id: input.searchId }) : await SearchModel.exists({ _id: input.searchId, userId: new import_mongoose28.Types.ObjectId(userId) });
    if (!ownsSearch) throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const searchPlace = await SearchPlaceModel.findOne({
      searchId: new import_mongoose28.Types.ObjectId(input.searchId),
      provider: input.business.provider,
      providerPlaceId: input.business.providerId
    }).select("provider providerPlaceId").lean().exec();
    if (!searchPlace) {
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Business result not found in this search.");
    }
    const isManager = user?.role === "LEAD_EXECUTIVE_MANAGER";
    const document = await SavedLeadModel.findOneAndUpdate(
      {
        userId: new import_mongoose28.Types.ObjectId(userId),
        provider: searchPlace.provider,
        providerPlaceId: searchPlace.providerPlaceId
      },
      {
        $set: {
          sourceSearchId: new import_mongoose28.Types.ObjectId(input.searchId),
          businessSnapshot: input.business,
          lastActivityAt: /* @__PURE__ */ new Date(),
          ...isManager ? {
            assignedManagerId: new import_mongoose28.Types.ObjectId(userId),
            assignedToUserId: new import_mongoose28.Types.ObjectId(userId),
            assignedPerson: user?.displayName ?? "Manager",
            assignedAt: /* @__PURE__ */ new Date()
          } : {}
        },
        $setOnInsert: {
          status: "NEW",
          stage: "NEW",
          priority: "MEDIUM",
          createdAt: /* @__PURE__ */ new Date()
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean().exec();
    return this.serialize(
      {
        ...document,
        assignedManagerName: isManager ? user?.displayName ?? null : null,
        assignedToName: isManager ? user?.displayName ?? null : null,
        assignedToEmail: isManager ? user?.email ?? null : null
      },
      [],
      []
    );
  }
  async list(userId, role, filters) {
    const scopeQuery = {};
    if (role === "ADMIN") {
      if (filters?.scope === "unassigned") {
        scopeQuery.assignedToUserId = null;
      } else if (filters?.scope === "assigned") {
        scopeQuery.assignedToUserId = import_mongoose28.default.trusted({ $ne: null });
      } else if (filters?.scope === "mine") {
        scopeQuery.assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
      }
      if (filters?.executiveId && import_mongoose28.Types.ObjectId.isValid(filters.executiveId)) {
        scopeQuery.assignedToUserId = new import_mongoose28.Types.ObjectId(filters.executiveId);
      }
    } else if (role === "LEAD_EXECUTIVE_MANAGER") {
      const subExecutives = await UserModel.find({ managerId: new import_mongoose28.Types.ObjectId(userId) }).select("_id").lean().exec();
      const subExecObjectIds = subExecutives.map((e) => e._id);
      const teamUserIds = [new import_mongoose28.Types.ObjectId(userId), ...subExecObjectIds];
      if (filters?.scope === "unassigned") {
        scopeQuery.$or = [
          { assignedToUserId: null },
          { assignedToUserId: new import_mongoose28.Types.ObjectId(userId) }
        ];
      } else if (filters?.scope === "mine") {
        scopeQuery.$or = [
          { userId: new import_mongoose28.Types.ObjectId(userId) },
          { assignedToUserId: new import_mongoose28.Types.ObjectId(userId) }
        ];
      } else if (filters?.scope === "assigned") {
        scopeQuery.$or = [
          { assignedToUserId: { $in: teamUserIds } },
          { assignedManagerId: new import_mongoose28.Types.ObjectId(userId) }
        ];
      } else if (filters?.executiveId && import_mongoose28.Types.ObjectId.isValid(filters.executiveId)) {
        scopeQuery.assignedToUserId = new import_mongoose28.Types.ObjectId(filters.executiveId);
      } else {
        scopeQuery.$or = [
          { userId: { $in: teamUserIds } },
          { userId: new import_mongoose28.Types.ObjectId(userId) },
          { assignedToUserId: { $in: teamUserIds } },
          { assignedManagerId: new import_mongoose28.Types.ObjectId(userId) },
          { assignedToUserId: null }
        ];
      }
    } else if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") {
      if (filters?.scope === "unassigned") {
        scopeQuery.assignedToUserId = null;
      } else {
        scopeQuery.$or = [
          { assignedToUserId: new import_mongoose28.Types.ObjectId(userId) },
          { userId: new import_mongoose28.Types.ObjectId(userId) }
        ];
      }
    } else {
      scopeQuery.userId = new import_mongoose28.Types.ObjectId(userId);
    }
    const conditions = [];
    if (Object.keys(scopeQuery).length > 0) {
      conditions.push(scopeQuery);
    }
    if (filters?.status && filters.status !== "all") {
      conditions.push({ status: filters.status });
    }
    if (filters?.stage && filters.stage !== "all") {
      conditions.push({ stage: filters.stage });
    }
    if (filters?.priority && filters.priority !== "all") {
      conditions.push({ priority: filters.priority });
    }
    if (filters?.search?.trim()) {
      const searchRegex = new RegExp(filters.search.trim(), "i");
      conditions.push({
        $or: [
          { "businessSnapshot.name": searchRegex },
          { "businessSnapshot.type": searchRegex },
          { "businessSnapshot.category": searchRegex },
          { "businessSnapshot.address.city": searchRegex }
        ]
      });
    }
    const query = conditions.length === 0 ? {} : conditions.length === 1 ? conditions[0] : { $and: conditions };
    const leads = await SavedLeadModel.find(query).sort({ lastActivityAt: -1, createdAt: -1 }).lean().exec();
    if (leads.length === 0) return [];
    const ids = leads.map((lead) => lead._id);
    const userIds = [
      ...new Set(
        leads.flatMap((l) => [
          l.assignedToUserId?.toString(),
          l.assignedByUserId?.toString(),
          l.assignedManagerId?.toString(),
          l.approvedByUserId?.toString()
        ]).filter((id) => typeof id === "string" && import_mongoose28.Types.ObjectId.isValid(id))
      )
    ];
    const [notes, tags, users] = await Promise.all([
      LeadNoteModel.find({ savedLeadId: import_mongoose28.default.trusted({ $in: ids }) }).sort({ createdAt: -1 }).lean().exec(),
      LeadTagModel.find({ savedLeadId: import_mongoose28.default.trusted({ $in: ids }) }).lean().exec(),
      userIds.length ? UserModel.find({
        _id: import_mongoose28.default.trusted({ $in: userIds.map((id) => new import_mongoose28.Types.ObjectId(id)) })
      }).lean().exec() : []
    ]);
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    return leads.map((lead) => {
      const assignedUser = lead.assignedToUserId ? userMap.get(lead.assignedToUserId.toString()) : null;
      const assignerUser = lead.assignedByUserId ? userMap.get(lead.assignedByUserId.toString()) : null;
      const managerUser = lead.assignedManagerId ? userMap.get(lead.assignedManagerId.toString()) : null;
      const approverUser = lead.approvedByUserId ? userMap.get(lead.approvedByUserId.toString()) : null;
      return this.serialize(
        {
          ...lead,
          assignedToName: assignedUser?.displayName ?? lead.assignedPerson ?? null,
          assignedToEmail: assignedUser?.email ?? null,
          assignedByName: assignerUser?.displayName ?? null,
          assignedManagerName: managerUser?.displayName ?? null,
          approvedByName: approverUser?.displayName ?? null
        },
        notes.filter((note) => note.savedLeadId.toString() === lead._id.toString()),
        tags.filter((tag) => tag.savedLeadId.toString() === lead._id.toString())
      );
    });
  }
  async get(userId, role, id) {
    this.assertValidId(id);
    const lead = await this.findLeadWithAuth(userId, role, id);
    const userIds = [
      lead.assignedToUserId?.toString(),
      lead.assignedByUserId?.toString(),
      lead.assignedManagerId?.toString(),
      lead.approvedByUserId?.toString()
    ].filter((item) => typeof item === "string" && import_mongoose28.Types.ObjectId.isValid(item));
    const [notes, tags, users] = await Promise.all([
      LeadNoteModel.find({ savedLeadId: id }).sort({ createdAt: -1 }).lean().exec(),
      LeadTagModel.find({ savedLeadId: id }).lean().exec(),
      userIds.length ? UserModel.find({
        _id: import_mongoose28.default.trusted({ $in: userIds.map((u) => new import_mongoose28.Types.ObjectId(u)) })
      }).lean().exec() : []
    ]);
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const assignedUser = lead.assignedToUserId ? userMap.get(lead.assignedToUserId.toString()) : null;
    const assignerUser = lead.assignedByUserId ? userMap.get(lead.assignedByUserId.toString()) : null;
    const managerUser = lead.assignedManagerId ? userMap.get(lead.assignedManagerId.toString()) : null;
    const approverUser = lead.approvedByUserId ? userMap.get(lead.approvedByUserId.toString()) : null;
    return this.serialize(
      {
        ...lead,
        assignedToName: assignedUser?.displayName ?? lead.assignedPerson ?? null,
        assignedToEmail: assignedUser?.email ?? null,
        assignedByName: assignerUser?.displayName ?? null,
        assignedManagerName: managerUser?.displayName ?? null,
        approvedByName: approverUser?.displayName ?? null
      },
      notes,
      tags
    );
  }
  async update(userId, role, id, input) {
    this.assertValidId(id);
    const lead = await this.findLeadWithAuth(userId, role, id);
    const values = { ...input, lastActivityAt: /* @__PURE__ */ new Date() };
    if (input.followUpAt !== void 0)
      values.followUpAt = input.followUpAt === null ? null : new Date(input.followUpAt);
    if (input.assignedToUserId !== void 0)
      values.assignedToUserId = input.assignedToUserId && import_mongoose28.Types.ObjectId.isValid(input.assignedToUserId) ? new import_mongoose28.Types.ObjectId(input.assignedToUserId) : null;
    if (input.assignedManagerId !== void 0)
      values.assignedManagerId = input.assignedManagerId && import_mongoose28.Types.ObjectId.isValid(input.assignedManagerId) ? new import_mongoose28.Types.ObjectId(input.assignedManagerId) : null;
    const isCompletionUpdate = input.stage === "WON" || input.status === "WON" || input.status === "CLOSED";
    if (isCompletionUpdate && (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE")) {
      if (lead.assignedManagerId) {
        values.approvalStatus = "PENDING_APPROVAL";
      }
    }
    const updated = await SavedLeadModel.findOneAndUpdate(
      { _id: id },
      { $set: values },
      { new: true }
    ).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Saved lead not found.");
    if (isCompletionUpdate && (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") && lead.assignedManagerId) {
      await LeadActivityModel.create({
        leadId: id,
        userId,
        activityType: "SUBMITTED_FOR_REVIEW",
        title: `Work completed by ${lead.assignedPerson ?? "Executive"} - submitted for Manager review`,
        description: "Executive submitted deal/stage completion for manager approval.",
        occurredAt: /* @__PURE__ */ new Date()
      });
    }
    if (input.stage && input.stage !== lead.stage) {
      await LeadActivityModel.create({
        leadId: id,
        userId,
        activityType: "STAGE_CHANGED",
        title: `Stage updated to ${input.stage}`,
        oldValue: lead.stage,
        newValue: input.stage,
        occurredAt: /* @__PURE__ */ new Date()
      });
    }
    if (input.status && input.status !== lead.status) {
      await LeadActivityModel.create({
        leadId: id,
        userId,
        activityType: "STATUS_CHANGED",
        title: `Status changed to ${input.status}`,
        oldValue: lead.status,
        newValue: input.status,
        occurredAt: /* @__PURE__ */ new Date()
      });
    }
    return this.get(userId, role, id);
  }
  async assign(adminUserId, leadId, input) {
    this.assertValidId(leadId);
    this.assertValidId(input.executiveUserId);
    const lead = await SavedLeadModel.findById(leadId).lean().exec();
    if (!lead) throw new AppError(404, "RESOURCE_NOT_FOUND", "Saved lead not found.");
    const [actorUser, targetUser] = await Promise.all([
      UserModel.findById(adminUserId).lean().exec(),
      UserModel.findById(input.executiveUserId).lean().exec()
    ]);
    if (!targetUser) throw new AppError(404, "RESOURCE_NOT_FOUND", "Executive user not found.");
    const isReassignment = Boolean(
      lead.assignedToUserId && lead.assignedToUserId.toString() !== input.executiveUserId
    );
    await LeadAssignmentModel.updateMany(
      { leadId, status: "ACTIVE" },
      { $set: { endedAt: /* @__PURE__ */ new Date(), status: "REASSIGNED" } }
    ).exec();
    await LeadAssignmentModel.create({
      leadId,
      assignedToUserId: input.executiveUserId,
      assignedByUserId: adminUserId,
      assignmentType: isReassignment ? "REASSIGNMENT" : "DIRECT",
      reason: input.reason ?? null,
      note: input.note ?? null,
      assignedAt: /* @__PURE__ */ new Date(),
      status: "ACTIVE"
    });
    let assignedManagerId = null;
    if (targetUser.role === "LEAD_EXECUTIVE_MANAGER") {
      assignedManagerId = new import_mongoose28.Types.ObjectId(targetUser._id.toString());
    } else if (targetUser.managerId) {
      assignedManagerId = new import_mongoose28.Types.ObjectId(targetUser.managerId.toString());
    } else if (actorUser?.role === "LEAD_EXECUTIVE_MANAGER") {
      assignedManagerId = new import_mongoose28.Types.ObjectId(actorUser._id.toString());
    } else if (lead.assignedManagerId) {
      assignedManagerId = new import_mongoose28.Types.ObjectId(lead.assignedManagerId.toString());
    }
    const updateSet = {
      assignedToUserId: new import_mongoose28.Types.ObjectId(input.executiveUserId),
      assignedPerson: targetUser.displayName,
      assignedManagerId,
      approvalStatus: "NONE",
      assignedByUserId: new import_mongoose28.Types.ObjectId(adminUserId),
      assignedAt: /* @__PURE__ */ new Date(),
      lastActivityAt: /* @__PURE__ */ new Date()
    };
    if (input.priority) updateSet.priority = input.priority;
    if (input.nextFollowUpAt) {
      updateSet.nextFollowUpAt = new Date(input.nextFollowUpAt);
      updateSet.followUpAt = new Date(input.nextFollowUpAt);
    }
    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateSet }).exec();
    const isDelegationByManager = actorUser?.role === "LEAD_EXECUTIVE_MANAGER";
    const isAssignmentToManager = targetUser.role === "LEAD_EXECUTIVE_MANAGER";
    let activityTitle = `Lead assigned to ${targetUser.displayName}`;
    if (isDelegationByManager) {
      activityTitle = `Work delegated to Sub-Executive ${targetUser.displayName}`;
    } else if (isAssignmentToManager) {
      activityTitle = `Work assigned to Manager ${targetUser.displayName}`;
    } else if (isReassignment) {
      activityTitle = `Lead reassigned to ${targetUser.displayName}`;
    }
    const activity = await LeadActivityModel.create({
      leadId,
      userId: adminUserId,
      activityType: isReassignment ? "REASSIGNED" : "ASSIGNED",
      title: activityTitle,
      description: input.note || input.reason || "",
      newValue: targetUser.displayName,
      occurredAt: /* @__PURE__ */ new Date()
    });
    if (input.nextFollowUpAt) {
      await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: input.executiveUserId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: input.priority || lead.priority || "MEDIUM",
        reason: input.reason || "Initial follow-up",
        sourceActivityId: activity._id,
        status: "PENDING"
      });
    }
    return this.get(adminUserId, actorUser?.role ?? "ADMIN", leadId);
  }
  async approveWork(managerUserId, role, leadId, note) {
    this.assertValidId(leadId);
    const lead = await SavedLeadModel.findById(leadId).lean().exec();
    if (!lead) throw new AppError(404, "RESOURCE_NOT_FOUND", "Saved lead not found.");
    const manager = await UserModel.findById(managerUserId).lean().exec();
    if (role !== "ADMIN" && role !== "LEAD_EXECUTIVE_MANAGER") {
      throw new AppError(403, "FORBIDDEN", "Only managers or admins can approve lead work.");
    }
    if (role === "LEAD_EXECUTIVE_MANAGER") {
      const subExecutives = await UserModel.find({ managerId: new import_mongoose28.Types.ObjectId(managerUserId) }).select("_id").lean().exec();
      const subExecIds = new Set(subExecutives.map((e) => e._id.toString()));
      const isLeadManager = lead.assignedManagerId?.toString() === managerUserId || lead.assignedToUserId?.toString() === managerUserId || lead.assignedToUserId && subExecIds.has(lead.assignedToUserId.toString());
      if (!isLeadManager) {
        throw new AppError(403, "FORBIDDEN", "You can only approve work for your team.");
      }
    }
    await SavedLeadModel.findByIdAndUpdate(leadId, {
      $set: {
        approvalStatus: "APPROVED",
        status: "WON",
        stage: "WON",
        approvedAt: /* @__PURE__ */ new Date(),
        approvedByUserId: new import_mongoose28.Types.ObjectId(managerUserId),
        managerReviewNotes: note ?? "Approved by manager",
        lastActivityAt: /* @__PURE__ */ new Date()
      }
    }).exec();
    await LeadActivityModel.create({
      leadId,
      userId: managerUserId,
      activityType: "APPROVED_BY_MANAGER",
      title: `Completed work approved by Manager ${manager?.displayName ?? ""}`,
      description: note ?? "All requirements and milestones verified.",
      occurredAt: /* @__PURE__ */ new Date()
    });
    return this.get(managerUserId, role, leadId);
  }
  async rejectWork(managerUserId, role, leadId, reason) {
    this.assertValidId(leadId);
    const lead = await SavedLeadModel.findById(leadId).lean().exec();
    if (!lead) throw new AppError(404, "RESOURCE_NOT_FOUND", "Saved lead not found.");
    const manager = await UserModel.findById(managerUserId).lean().exec();
    if (role !== "ADMIN" && role !== "LEAD_EXECUTIVE_MANAGER") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only managers or admins can reject/request revision on work."
      );
    }
    await SavedLeadModel.findByIdAndUpdate(leadId, {
      $set: {
        approvalStatus: "REJECTED",
        status: "ACTIVE",
        stage: "FOLLOW_UP",
        managerReviewNotes: reason,
        lastActivityAt: /* @__PURE__ */ new Date()
      }
    }).exec();
    await LeadActivityModel.create({
      leadId,
      userId: managerUserId,
      activityType: "REJECTED_BY_MANAGER",
      title: `Revision requested by Manager ${manager?.displayName ?? ""}`,
      description: reason,
      occurredAt: /* @__PURE__ */ new Date()
    });
    return this.get(managerUserId, role, leadId);
  }
  async recordActivity(userId, role, leadId, input) {
    this.assertValidId(leadId);
    const lead = await this.findLeadWithAuth(userId, role, leadId);
    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : /* @__PURE__ */ new Date();
    const activity = await LeadActivityModel.create({
      leadId,
      userId,
      activityType: input.activityType,
      title: input.title,
      description: input.description,
      outcome: input.outcome ?? null,
      occurredAt,
      location: input.location ?? null
    });
    const updateFields = {
      lastActivityAt: occurredAt
    };
    if (["CALL", "MEETING", "VISIT", "WHATSAPP", "EMAIL"].includes(input.activityType)) {
      updateFields.lastContactedAt = occurredAt;
    }
    if (input.stageChange) {
      updateFields.stage = input.stageChange;
    }
    if (input.statusChange) {
      updateFields.status = input.statusChange;
    }
    if (input.nextFollowUpAt) {
      updateFields.nextFollowUpAt = new Date(input.nextFollowUpAt);
      updateFields.followUpAt = new Date(input.nextFollowUpAt);
    }
    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateFields }).exec();
    if (input.nextFollowUpAt) {
      await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: lead.assignedToUserId ?? userId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: lead.priority ?? "MEDIUM",
        reason: input.nextFollowUpReason || `${input.activityType} follow-up`,
        sourceActivityId: activity._id,
        status: "PENDING"
      });
    }
    const user = await UserModel.findById(userId).lean().exec();
    return {
      id: activity._id.toString(),
      leadId,
      userId,
      userName: user?.displayName ?? "User",
      userEmail: user?.email ?? "",
      activityType: activity.activityType,
      title: activity.title,
      description: activity.description,
      outcome: activity.outcome ?? null,
      oldValue: activity.oldValue ?? null,
      newValue: activity.newValue ?? null,
      occurredAt: activity.occurredAt.toISOString(),
      location: activity.location ?? null,
      createdAt: activity.createdAt.toISOString()
    };
  }
  async recordVisit(userId, role, leadId, input) {
    this.assertValidId(leadId);
    const lead = await this.findLeadWithAuth(userId, role, leadId);
    const visit = await LeadVisitModel.create({
      leadId,
      executiveUserId: userId,
      visitDate: input.visitDate,
      checkInAt: input.checkInAt ? new Date(input.checkInAt) : null,
      checkOutAt: input.checkOutAt ? new Date(input.checkOutAt) : null,
      visitType: input.visitType,
      address: input.address ?? null,
      contactPerson: input.contactPerson ?? null,
      purpose: input.purpose,
      outcome: input.outcome,
      notes: input.notes,
      nextAction: input.nextAction ?? null,
      nextFollowUpAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null
    });
    const activity = await LeadActivityModel.create({
      leadId,
      userId,
      activityType: "VISIT",
      title: `Visit: ${input.purpose}`,
      description: input.notes || `Visited ${input.contactPerson || "client"} - Outcome: ${input.outcome}`,
      outcome: input.outcome,
      location: input.address ?? null,
      occurredAt: input.checkInAt ? new Date(input.checkInAt) : /* @__PURE__ */ new Date()
    });
    const updateFields = {
      lastActivityAt: /* @__PURE__ */ new Date(),
      lastContactedAt: /* @__PURE__ */ new Date()
    };
    if (input.outcome === "CLOSED_WON") {
      updateFields.stage = "WON";
      updateFields.status = "WON";
    } else if (input.outcome === "CLOSED_LOST") {
      updateFields.stage = "LOST";
      updateFields.status = "LOST";
    } else if (input.outcome === "PROPOSAL_REQUESTED") {
      updateFields.stage = "PROPOSAL";
    }
    if (input.nextFollowUpAt) {
      updateFields.nextFollowUpAt = new Date(input.nextFollowUpAt);
      updateFields.followUpAt = new Date(input.nextFollowUpAt);
      await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: lead.assignedToUserId ?? userId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: "HIGH",
        reason: input.nextAction || "Visit follow-up",
        sourceActivityId: activity._id,
        status: "PENDING"
      });
    }
    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateFields }).exec();
    const executive = await UserModel.findById(userId).lean().exec();
    return {
      id: visit._id.toString(),
      leadId,
      executiveUserId: userId,
      executiveName: executive?.displayName ?? "Executive",
      visitDate: visit.visitDate,
      checkInAt: visit.checkInAt?.toISOString() ?? null,
      checkOutAt: visit.checkOutAt?.toISOString() ?? null,
      visitType: visit.visitType,
      address: visit.address ?? null,
      latitude: visit.latitude ?? null,
      longitude: visit.longitude ?? null,
      contactPerson: visit.contactPerson ?? null,
      purpose: visit.purpose,
      outcome: visit.outcome,
      notes: visit.notes,
      nextAction: visit.nextAction ?? null,
      nextFollowUpAt: visit.nextFollowUpAt?.toISOString() ?? null,
      createdAt: visit.createdAt.toISOString()
    };
  }
  async getActivities(userId, role, leadId, filters) {
    const query = {};
    if (leadId) {
      this.assertValidId(leadId);
      await this.findLeadWithAuth(userId, role, leadId);
      query.leadId = new import_mongoose28.Types.ObjectId(leadId);
    } else if (role === "LEAD_EXECUTIVE_MANAGER") {
      const subExecutives = await UserModel.find({ managerId: new import_mongoose28.Types.ObjectId(userId) }).select("_id").lean().exec();
      const teamUserIds = [new import_mongoose28.Types.ObjectId(userId), ...subExecutives.map((e) => e._id)];
      query.userId = { $in: teamUserIds };
    } else if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") {
      query.userId = new import_mongoose28.Types.ObjectId(userId);
    } else if (role !== "ADMIN") {
      query.userId = new import_mongoose28.Types.ObjectId(userId);
    }
    if (filters?.executiveId && import_mongoose28.Types.ObjectId.isValid(filters.executiveId)) {
      query.userId = new import_mongoose28.Types.ObjectId(filters.executiveId);
    }
    if (filters?.type && filters.type !== "all") {
      query.activityType = filters.type;
    }
    const activities = await LeadActivityModel.find(query).sort({ occurredAt: -1, createdAt: -1 }).limit(filters?.limit ?? 100).lean().exec();
    if (activities.length === 0) return [];
    const userIds = [...new Set(activities.map((a) => a.userId.toString()))].filter(
      (id) => Boolean(id) && import_mongoose28.Types.ObjectId.isValid(id)
    );
    const leadIds = [...new Set(activities.map((a) => a.leadId.toString()))].filter(
      (id) => Boolean(id) && import_mongoose28.Types.ObjectId.isValid(id)
    );
    const [users, leads] = await Promise.all([
      userIds.length ? UserModel.find({
        _id: import_mongoose28.default.trusted({ $in: userIds.map((id) => new import_mongoose28.Types.ObjectId(id)) })
      }).lean().exec() : [],
      leadIds.length ? SavedLeadModel.find({
        _id: import_mongoose28.default.trusted({ $in: leadIds.map((id) => new import_mongoose28.Types.ObjectId(id)) })
      }).lean().exec() : []
    ]);
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));
    return activities.map((act) => {
      const user = userMap.get(act.userId.toString());
      const lead = leadMap.get(act.leadId.toString());
      const snapshot = lead?.businessSnapshot;
      const addr = snapshot?.address;
      return {
        id: act._id.toString(),
        leadId: act.leadId.toString(),
        leadName: snapshot?.name ?? void 0,
        leadCity: addr?.city ?? void 0,
        userId: act.userId.toString(),
        userName: user?.displayName ?? "User",
        userEmail: user?.email ?? "",
        activityType: act.activityType,
        title: act.title,
        description: act.description ?? "",
        outcome: act.outcome ?? null,
        oldValue: act.oldValue ?? null,
        newValue: act.newValue ?? null,
        occurredAt: act.occurredAt.toISOString(),
        location: act.location ?? null,
        createdAt: act.createdAt.toISOString()
      };
    });
  }
  async getVisits(userId, role, leadId, filters) {
    const query = {};
    if (leadId) {
      this.assertValidId(leadId);
      await this.findLeadWithAuth(userId, role, leadId);
      query.leadId = new import_mongoose28.Types.ObjectId(leadId);
    } else if (role === "LEAD_EXECUTIVE_MANAGER") {
      const subExecutives = await UserModel.find({ managerId: new import_mongoose28.Types.ObjectId(userId) }).select("_id").lean().exec();
      const teamUserIds = [new import_mongoose28.Types.ObjectId(userId), ...subExecutives.map((e) => e._id)];
      query.executiveUserId = { $in: teamUserIds };
    } else if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") {
      query.executiveUserId = new import_mongoose28.Types.ObjectId(userId);
    } else if (role !== "ADMIN") {
      query.executiveUserId = new import_mongoose28.Types.ObjectId(userId);
    }
    if (filters?.executiveId && import_mongoose28.Types.ObjectId.isValid(filters.executiveId)) {
      query.executiveUserId = new import_mongoose28.Types.ObjectId(filters.executiveId);
    }
    if (filters?.outcome && filters.outcome !== "all") {
      query.outcome = filters.outcome;
    }
    const visits = await LeadVisitModel.find(query).sort({ visitDate: -1, createdAt: -1 }).lean().exec();
    if (visits.length === 0) return [];
    const userIds = [...new Set(visits.map((v) => v.executiveUserId.toString()))].filter(
      (id) => Boolean(id) && import_mongoose28.Types.ObjectId.isValid(id)
    );
    const leadIds = [...new Set(visits.map((v) => v.leadId.toString()))].filter(
      (id) => Boolean(id) && import_mongoose28.Types.ObjectId.isValid(id)
    );
    const [users, leads] = await Promise.all([
      userIds.length ? UserModel.find({
        _id: import_mongoose28.default.trusted({ $in: userIds.map((id) => new import_mongoose28.Types.ObjectId(id)) })
      }).lean().exec() : [],
      leadIds.length ? SavedLeadModel.find({
        _id: import_mongoose28.default.trusted({ $in: leadIds.map((id) => new import_mongoose28.Types.ObjectId(id)) })
      }).lean().exec() : []
    ]);
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));
    return visits.map((v) => {
      const exec = userMap.get(v.executiveUserId.toString());
      const lead = leadMap.get(v.leadId.toString());
      const snapshot = lead?.businessSnapshot;
      const addr = snapshot?.address;
      return {
        id: v._id.toString(),
        leadId: v.leadId.toString(),
        leadName: snapshot?.name ?? void 0,
        leadCity: addr?.city ?? void 0,
        executiveUserId: v.executiveUserId.toString(),
        executiveName: exec?.displayName ?? "Executive",
        executiveEmail: exec?.email ?? "",
        visitDate: v.visitDate,
        checkInAt: v.checkInAt?.toISOString() ?? null,
        checkOutAt: v.checkOutAt?.toISOString() ?? null,
        visitType: v.visitType,
        address: v.address ?? addr?.full ?? null,
        latitude: v.latitude ?? null,
        longitude: v.longitude ?? null,
        contactPerson: v.contactPerson ?? null,
        purpose: v.purpose,
        outcome: v.outcome,
        notes: v.notes ?? "",
        nextAction: v.nextAction ?? null,
        nextFollowUpAt: v.nextFollowUpAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString()
      };
    });
  }
  async getAssignments(userId, role, leadId) {
    this.assertValidId(leadId);
    await this.findLeadWithAuth(userId, role, leadId);
    const assignments = await LeadAssignmentModel.find({ leadId: new import_mongoose28.Types.ObjectId(leadId) }).sort({ assignedAt: -1 }).lean().exec();
    if (assignments.length === 0) return [];
    const userIds = [
      ...new Set(
        assignments.flatMap((a) => [a.assignedToUserId.toString(), a.assignedByUserId.toString()])
      )
    ].filter((id) => Boolean(id) && import_mongoose28.Types.ObjectId.isValid(id));
    const users = userIds.length ? await UserModel.find({
      _id: import_mongoose28.default.trusted({ $in: userIds.map((id) => new import_mongoose28.Types.ObjectId(id)) })
    }).lean().exec() : [];
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    return assignments.map((a) => {
      const assignedTo = userMap.get(a.assignedToUserId.toString());
      const assignedBy = userMap.get(a.assignedByUserId.toString());
      return {
        id: a._id.toString(),
        leadId: a.leadId.toString(),
        assignedToUserId: a.assignedToUserId.toString(),
        assignedToName: assignedTo?.displayName ?? "Executive",
        assignedToEmail: assignedTo?.email ?? "",
        assignedByUserId: a.assignedByUserId.toString(),
        assignedByName: assignedBy?.displayName ?? "Admin",
        assignmentType: a.assignmentType,
        reason: a.reason ?? null,
        note: a.note ?? null,
        assignedAt: a.assignedAt.toISOString(),
        endedAt: a.endedAt?.toISOString() ?? null,
        status: a.status
      };
    });
  }
  async getFollowUps(userId, role, filter, leadId, executiveId) {
    const now = /* @__PURE__ */ new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const query = {};
    if (leadId && import_mongoose28.Types.ObjectId.isValid(leadId)) {
      query.leadId = new import_mongoose28.Types.ObjectId(leadId);
    }
    if (role === "LEAD_EXECUTIVE_MANAGER") {
      const subExecutives = await UserModel.find({ managerId: new import_mongoose28.Types.ObjectId(userId) }).select("_id").lean().exec();
      const teamUserIds = [new import_mongoose28.Types.ObjectId(userId), ...subExecutives.map((e) => e._id)];
      query.assignedToUserId = { $in: teamUserIds };
    } else if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") {
      query.assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
    } else if (role !== "ADMIN") {
      query.assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
    }
    if (executiveId && import_mongoose28.Types.ObjectId.isValid(executiveId)) {
      query.assignedToUserId = new import_mongoose28.Types.ObjectId(executiveId);
    }
    if (filter === "today") {
      query.dueAt = import_mongoose28.default.trusted({ $gte: startOfToday, $lte: endOfToday });
      query.status = "PENDING";
    } else if (filter === "upcoming") {
      query.dueAt = import_mongoose28.default.trusted({ $gt: endOfToday });
      query.status = "PENDING";
    } else if (filter === "overdue") {
      query.dueAt = import_mongoose28.default.trusted({ $lt: startOfToday });
      query.status = "PENDING";
    } else if (filter === "completed") {
      query.status = "COMPLETED";
    }
    const followUps = await LeadFollowUpModel.find(query).sort({ dueAt: 1, createdAt: -1 }).lean().exec();
    if (followUps.length === 0) return [];
    const leadIds = followUps.map((f) => f.leadId).filter((id) => Boolean(id) && import_mongoose28.Types.ObjectId.isValid(id.toString()));
    const userIds = followUps.map((f) => f.assignedToUserId).filter((id) => Boolean(id) && import_mongoose28.Types.ObjectId.isValid(id.toString()));
    const [leads, users] = await Promise.all([
      leadIds.length ? SavedLeadModel.find({ _id: import_mongoose28.default.trusted({ $in: leadIds }) }).lean().exec() : [],
      userIds.length ? UserModel.find({ _id: import_mongoose28.default.trusted({ $in: userIds }) }).lean().exec() : []
    ]);
    const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    return followUps.map((f) => {
      const lead = leadMap.get(f.leadId.toString());
      const user = userMap.get(f.assignedToUserId.toString());
      const snapshot = lead?.businessSnapshot;
      const isOverdue = f.status === "PENDING" && f.dueAt < startOfToday;
      return {
        id: f._id.toString(),
        leadId: f.leadId.toString(),
        leadName: snapshot?.name ?? "Lead",
        companyName: snapshot?.name ?? "Company",
        assignedToUserId: f.assignedToUserId.toString(),
        assignedToName: user?.displayName ?? "Executive",
        dueAt: f.dueAt.toISOString(),
        priority: f.priority,
        status: isOverdue ? "OVERDUE" : f.status,
        reason: f.reason ?? "",
        sourceActivityId: f.sourceActivityId?.toString() ?? null,
        completedAt: f.completedAt?.toISOString() ?? null,
        createdAt: f.createdAt.toISOString()
      };
    });
  }
  async createFollowUp(userId, role, input) {
    this.assertValidId(input.leadId);
    const lead = await this.findLeadWithAuth(userId, role, input.leadId);
    const assignedToUserId = input.assignedToUserId && import_mongoose28.Types.ObjectId.isValid(input.assignedToUserId) ? input.assignedToUserId : lead.assignedToUserId?.toString() ?? userId;
    const dueAt = new Date(input.dueAt);
    const followUp = await LeadFollowUpModel.create({
      leadId: input.leadId,
      assignedToUserId,
      dueAt,
      priority: input.priority || lead.priority || "MEDIUM",
      reason: input.reason,
      status: "PENDING"
    });
    await LeadActivityModel.create({
      leadId: input.leadId,
      userId,
      activityType: "FOLLOW_UP",
      title: `Follow-up scheduled: ${input.reason}`,
      description: `Scheduled for ${dueAt.toLocaleDateString()} (${input.priority || "MEDIUM"} priority)`,
      occurredAt: /* @__PURE__ */ new Date()
    });
    await SavedLeadModel.findByIdAndUpdate(input.leadId, {
      $set: {
        nextFollowUpAt: dueAt,
        followUpAt: dueAt,
        lastActivityAt: /* @__PURE__ */ new Date()
      }
    }).exec();
    const assignedUser = await UserModel.findById(assignedToUserId).lean().exec();
    const snapshot = lead.businessSnapshot;
    return {
      id: followUp._id.toString(),
      leadId: input.leadId,
      leadName: snapshot?.name ?? "Lead",
      companyName: snapshot?.name ?? "Company",
      assignedToUserId,
      assignedToName: assignedUser?.displayName ?? "Executive",
      dueAt: followUp.dueAt.toISOString(),
      priority: followUp.priority,
      status: "PENDING",
      reason: followUp.reason ?? "",
      sourceActivityId: null,
      completedAt: null,
      createdAt: followUp.createdAt.toISOString()
    };
  }
  async updateFollowUp(userId, role, followUpId, input) {
    this.assertValidId(followUpId);
    const query = { _id: followUpId };
    if (role === "EXECUTIVE") query.assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
    const updateSet = {};
    if (input.dueAt) updateSet.dueAt = new Date(input.dueAt);
    if (input.priority) updateSet.priority = input.priority;
    if (input.reason) updateSet.reason = input.reason;
    if (input.status) {
      updateSet.status = input.status;
      if (input.status === "COMPLETED") updateSet.completedAt = /* @__PURE__ */ new Date();
    }
    if (input.assignedToUserId && import_mongoose28.Types.ObjectId.isValid(input.assignedToUserId)) {
      updateSet.assignedToUserId = new import_mongoose28.Types.ObjectId(input.assignedToUserId);
    }
    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: updateSet },
      { new: true }
    ).exec();
    if (!followUp) throw new AppError(404, "RESOURCE_NOT_FOUND", "Follow-up not found.");
    if (input.dueAt) {
      await SavedLeadModel.findByIdAndUpdate(followUp.leadId, {
        $set: { nextFollowUpAt: new Date(input.dueAt), lastActivityAt: /* @__PURE__ */ new Date() }
      }).exec();
    }
    await LeadActivityModel.create({
      leadId: followUp.leadId,
      userId,
      activityType: "FOLLOW_UP",
      title: `Follow-up updated: ${followUp.reason}`,
      description: input.status === "COMPLETED" ? "Marked as completed" : "Details updated",
      occurredAt: /* @__PURE__ */ new Date()
    });
    const [lead, user] = await Promise.all([
      SavedLeadModel.findById(followUp.leadId).lean().exec(),
      UserModel.findById(followUp.assignedToUserId).lean().exec()
    ]);
    const snapshot = lead?.businessSnapshot;
    return {
      id: followUp._id.toString(),
      leadId: followUp.leadId.toString(),
      leadName: snapshot?.name ?? "Lead",
      companyName: snapshot?.name ?? "Company",
      assignedToUserId: followUp.assignedToUserId.toString(),
      assignedToName: user?.displayName ?? "Executive",
      dueAt: followUp.dueAt.toISOString(),
      priority: followUp.priority,
      status: followUp.status,
      reason: followUp.reason ?? "",
      sourceActivityId: followUp.sourceActivityId?.toString() ?? null,
      completedAt: followUp.completedAt?.toISOString() ?? null,
      createdAt: followUp.createdAt.toISOString()
    };
  }
  async completeFollowUp(userId, role, followUpId) {
    this.assertValidId(followUpId);
    const query = { _id: followUpId };
    if (role === "EXECUTIVE") query.assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: { status: "COMPLETED", completedAt: /* @__PURE__ */ new Date() } },
      { new: true }
    ).exec();
    if (!followUp) throw new AppError(404, "RESOURCE_NOT_FOUND", "Follow-up not found.");
    await LeadActivityModel.create({
      leadId: followUp.leadId,
      userId,
      activityType: "FOLLOW_UP",
      title: `Follow-up completed: ${followUp.reason}`,
      occurredAt: /* @__PURE__ */ new Date()
    });
  }
  async cancelFollowUp(userId, role, followUpId) {
    this.assertValidId(followUpId);
    const query = { _id: followUpId };
    if (role === "EXECUTIVE") query.assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: { status: "CANCELLED" } },
      { new: true }
    ).exec();
    if (!followUp) throw new AppError(404, "RESOURCE_NOT_FOUND", "Follow-up not found.");
    await LeadActivityModel.create({
      leadId: followUp.leadId,
      userId,
      activityType: "FOLLOW_UP",
      title: `Follow-up cancelled: ${followUp.reason}`,
      occurredAt: /* @__PURE__ */ new Date()
    });
  }
  async listWorkAssignments(userId, role, filters) {
    const query = {};
    if (filters?.leadId) this.assertValidId(filters.leadId);
    if (role === "LEAD_EXECUTIVE_MANAGER") query.managerId = new import_mongoose28.Types.ObjectId(userId);
    else if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE")
      query.assignedToUserId = new import_mongoose28.Types.ObjectId(userId);
    else if (role !== "ADMIN") throw new AppError(403, "FORBIDDEN", "Access denied.");
    if (filters?.leadId) query.leadId = new import_mongoose28.Types.ObjectId(filters.leadId);
    if (filters?.status) query.status = filters.status;
    if (filters?.assignedToUserId && role !== "FIELD_EXECUTIVE" && role !== "EXECUTIVE") {
      this.assertValidId(filters.assignedToUserId);
      query.assignedToUserId = new import_mongoose28.Types.ObjectId(filters.assignedToUserId);
    }
    const docs = await WorkAssignmentModel.find(query).sort({ dueAt: 1, createdAt: -1 }).limit(500).lean().exec();
    const ids = [
      ...new Set(
        docs.flatMap(
          (doc) => [doc.leadId, doc.managerId, doc.assignedToUserId, doc.assignedByUserId].map(String)
        )
      )
    ];
    const [leads, users] = await Promise.all([
      docs.length ? SavedLeadModel.find({ _id: { $in: docs.map((doc) => doc.leadId) } }).select("businessSnapshot").lean().exec() : [],
      ids.length ? UserModel.find({ _id: { $in: ids } }).select("displayName email").lean().exec() : []
    ]);
    const leadMap = new Map(leads.map((lead) => [lead._id.toString(), lead]));
    const userMap = new Map(users.map((user) => [user._id.toString(), user]));
    return docs.map((doc) => this.serializeWorkAssignment(doc, leadMap, userMap));
  }
  async createWorkAssignment(userId, role, input) {
    if (role !== "LEAD_EXECUTIVE_MANAGER" && role !== "ADMIN")
      throw new AppError(403, "FORBIDDEN", "Only a Manager can assign team work.");
    this.assertValidId(input.leadId);
    this.assertValidId(input.assignedToUserId);
    const lead = await this.findLeadWithAuth(userId, role, input.leadId);
    const target = await UserModel.findOne({
      _id: new import_mongoose28.Types.ObjectId(input.assignedToUserId),
      role: "FIELD_EXECUTIVE",
      status: "ACTIVE"
    }).lean().exec();
    if (!target) throw new AppError(404, "RESOURCE_NOT_FOUND", "Active Sub-Executive not found.");
    const managerId = role === "LEAD_EXECUTIVE_MANAGER" ? new import_mongoose28.Types.ObjectId(userId) : lead.assignedManagerId;
    if (!managerId)
      throw new AppError(409, "INVALID_STATE", "Lead must have a Manager before work is assigned.");
    if (target.managerId?.toString() !== managerId.toString())
      throw new AppError(403, "FORBIDDEN", "Sub-Executive is not in this Manager team.");
    const doc = await WorkAssignmentModel.create({
      leadId: new import_mongoose28.Types.ObjectId(input.leadId),
      managerId,
      assignedToUserId: target._id,
      assignedByUserId: new import_mongoose28.Types.ObjectId(userId),
      type: input.type,
      priority: input.priority,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      instructions: input.instructions,
      status: "ASSIGNED"
    });
    await SavedLeadModel.findByIdAndUpdate(input.leadId, {
      $set: {
        assignedToUserId: target._id,
        assignedPerson: target.displayName,
        assignedManagerId: managerId,
        assignedByUserId: new import_mongoose28.Types.ObjectId(userId),
        assignedAt: /* @__PURE__ */ new Date(),
        lastActivityAt: /* @__PURE__ */ new Date()
      }
    }).exec();
    await LeadActivityModel.create({
      leadId: input.leadId,
      userId,
      activityType: "ASSIGNED",
      title: `${input.type.replace("_", " ")} assigned to ${target.displayName}`,
      description: input.instructions,
      newValue: target.displayName,
      occurredAt: /* @__PURE__ */ new Date(),
      metadata: { workAssignmentId: doc._id.toString(), workType: input.type }
    });
    const [leadDoc, users] = await Promise.all([
      SavedLeadModel.findById(input.leadId).select("businessSnapshot").lean().exec(),
      UserModel.find({ _id: { $in: [managerId, target._id, new import_mongoose28.Types.ObjectId(userId)] } }).select("displayName email").lean().exec()
    ]);
    return this.serializeWorkAssignment(
      doc.toObject(),
      new Map(leadDoc ? [[leadDoc._id.toString(), leadDoc]] : []),
      new Map(users.map((user) => [user._id.toString(), user]))
    );
  }
  async updateWorkAssignment(userId, role, id, input) {
    this.assertValidId(id);
    const doc = await WorkAssignmentModel.findById(id).lean().exec();
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Work assignment not found.");
    const isManager = role === "LEAD_EXECUTIVE_MANAGER" && doc.managerId.toString() === userId;
    const isAssignee = (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") && doc.assignedToUserId.toString() === userId;
    if (role !== "ADMIN" && !isManager && !isAssignee)
      throw new AppError(403, "FORBIDDEN", "You cannot update this work assignment.");
    const set = {};
    if (input.status) {
      if (!isManager && !["IN_PROGRESS", "COMPLETED", "PENDING_REVIEW"].includes(input.status))
        throw new AppError(403, "FORBIDDEN", "Only the Manager can review or reassign work.");
      set.status = input.status;
      if (input.status === "COMPLETED" || input.status === "APPROVED") set.completedAt = /* @__PURE__ */ new Date();
    }
    if (input.completionNotes !== void 0) set.completionNotes = input.completionNotes;
    if (isManager && input.assignedToUserId && input.assignedToUserId !== doc.assignedToUserId.toString()) {
      this.assertValidId(input.assignedToUserId);
      const target = await UserModel.findOne({
        _id: input.assignedToUserId,
        role: "FIELD_EXECUTIVE",
        status: "ACTIVE",
        managerId: doc.managerId
      }).lean().exec();
      if (!target)
        throw new AppError(404, "RESOURCE_NOT_FOUND", "Sub-Executive is not in this Manager team.");
      set.assignedToUserId = target._id;
      set.previousAssigneeId = doc.assignedToUserId;
      set.status = "ASSIGNED";
    }
    for (const key of ["scheduledAt", "dueAt"]) {
      const value = input[key];
      if (value !== void 0) set[key] = value ? new Date(value) : null;
    }
    if (input.instructions !== void 0) set.instructions = input.instructions;
    if (input.priority) set.priority = input.priority;
    const updated = await WorkAssignmentModel.findByIdAndUpdate(id, { $set: set }, { new: true }).lean().exec();
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Work assignment not found.");
    if (set.assignedToUserId) {
      const assignee = await UserModel.findById(set.assignedToUserId).select("displayName").lean().exec();
      await SavedLeadModel.findByIdAndUpdate(doc.leadId, {
        $set: {
          assignedToUserId: set.assignedToUserId,
          assignedPerson: assignee?.displayName ?? "Sub-Executive",
          assignedManagerId: doc.managerId,
          assignedByUserId: new import_mongoose28.Types.ObjectId(userId),
          assignedAt: /* @__PURE__ */ new Date(),
          lastActivityAt: /* @__PURE__ */ new Date()
        }
      }).exec();
    }
    const activityType = set.assignedToUserId ? "REASSIGNED" : "STATUS_CHANGED";
    await LeadActivityModel.create({
      leadId: doc.leadId,
      userId,
      activityType,
      title: set.assignedToUserId ? "Work reassigned to Sub-Executive" : `Work status changed to ${updated.status}`,
      description: input.completionNotes ?? "",
      oldValue: doc.status,
      newValue: updated.status,
      occurredAt: /* @__PURE__ */ new Date(),
      metadata: { workAssignmentId: id }
    });
    return (await this.listWorkAssignments(userId, role, { leadId: doc.leadId.toString() })).find(
      (item) => item.id === id
    ) ?? (await this.listWorkAssignments("" + userId, role, { leadId: doc.leadId.toString() })).find(
      (item) => item.id === id
    );
  }
  serializeWorkAssignment(doc, leads, users) {
    const snapshot = leads.get(String(doc.leadId))?.businessSnapshot;
    const user = (id) => users.get(String(id));
    return {
      id: String(doc._id),
      leadId: String(doc.leadId),
      leadName: snapshot?.name ?? void 0,
      managerId: String(doc.managerId),
      managerName: user(doc.managerId)?.displayName,
      assignedToUserId: String(doc.assignedToUserId),
      assignedToName: user(doc.assignedToUserId)?.displayName,
      assignedByUserId: String(doc.assignedByUserId),
      assignedByName: user(doc.assignedByUserId)?.displayName,
      type: doc.type,
      status: doc.status,
      priority: doc.priority,
      scheduledAt: doc.scheduledAt?.toISOString?.() ?? null,
      dueAt: doc.dueAt?.toISOString?.() ?? null,
      instructions: doc.instructions ?? "",
      completionNotes: doc.completionNotes ?? null,
      previousAssigneeId: doc.previousAssigneeId ? String(doc.previousAssigneeId) : null,
      completedAt: doc.completedAt?.toISOString?.() ?? null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString()
    };
  }
  async getOverviewStats(userId, role) {
    const scopeQuery = {};
    const validUserId = userId && import_mongoose28.Types.ObjectId.isValid(userId) ? new import_mongoose28.Types.ObjectId(userId) : null;
    let teamUserIds = [];
    if (role === "LEAD_EXECUTIVE_MANAGER") {
      let subExecutives = [];
      if (validUserId) {
        subExecutives = await UserModel.find({ managerId: validUserId }).select("_id").lean().exec();
      }
      teamUserIds = validUserId ? [validUserId, ...subExecutives.map((e) => e._id)] : subExecutives.map((e) => e._id);
      if (teamUserIds.length > 0) {
        scopeQuery.$or = [
          { userId: { $in: teamUserIds } },
          { assignedToUserId: { $in: teamUserIds } },
          { assignedToUserId: null }
        ];
      }
    } else if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") {
      if (validUserId) {
        scopeQuery.$or = [
          { assignedToUserId: validUserId },
          { userId: validUserId }
        ];
      }
    } else if (role !== "ADMIN") {
      if (validUserId) {
        scopeQuery.userId = validUserId;
      }
    }
    const now = /* @__PURE__ */ new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    try {
      const [
        totalLeads,
        unassignedLeads,
        assignedLeads,
        activeLeads,
        wonLeads,
        lostLeads,
        followUpsDueToday,
        overdueFollowUps,
        stageCounts,
        priorityCounts
      ] = await Promise.all([
        SavedLeadModel.countDocuments(scopeQuery).exec(),
        SavedLeadModel.countDocuments({ ...scopeQuery, assignedToUserId: null }).exec(),
        SavedLeadModel.countDocuments({
          ...scopeQuery,
          assignedToUserId: import_mongoose28.default.trusted({ $ne: null })
        }).exec(),
        SavedLeadModel.countDocuments({
          ...scopeQuery,
          status: import_mongoose28.default.trusted({
            $in: ["NEW", "CONTACTED", "INTERESTED", "FOLLOW_UP", "PROPOSAL", "OPEN", "ACTIVE"]
          })
        }).exec(),
        SavedLeadModel.countDocuments({ ...scopeQuery, status: "WON" }).exec(),
        SavedLeadModel.countDocuments({ ...scopeQuery, status: "LOST" }).exec(),
        LeadFollowUpModel.countDocuments({
          ...role === "FIELD_EXECUTIVE" || role === "EXECUTIVE" ? validUserId ? { assignedToUserId: validUserId } : {} : role === "LEAD_EXECUTIVE_MANAGER" ? teamUserIds.length > 0 ? { assignedToUserId: { $in: teamUserIds } } : {} : {},
          status: "PENDING",
          dueAt: { $gte: startOfToday, $lte: endOfToday }
        }).exec(),
        LeadFollowUpModel.countDocuments({
          ...role === "FIELD_EXECUTIVE" || role === "EXECUTIVE" ? validUserId ? { assignedToUserId: validUserId } : {} : role === "LEAD_EXECUTIVE_MANAGER" ? teamUserIds.length > 0 ? { assignedToUserId: { $in: teamUserIds } } : {} : {},
          status: "PENDING",
          dueAt: { $lt: startOfToday }
        }).exec(),
        SavedLeadModel.aggregate([
          ...Object.keys(scopeQuery).length > 0 ? [{ $match: scopeQuery }] : [],
          { $group: { _id: "$stage", count: { $sum: 1 } } }
        ]).exec(),
        SavedLeadModel.aggregate([
          ...Object.keys(scopeQuery).length > 0 ? [{ $match: scopeQuery }] : [],
          { $group: { _id: "$priority", count: { $sum: 1 } } }
        ]).exec()
      ]);
      const leadsByStage = {};
      for (const item of stageCounts) {
        if (item._id) leadsByStage[item._id] = item.count;
      }
      const leadsByPriority = {};
      for (const item of priorityCounts) {
        if (item._id) leadsByPriority[item._id] = item.count;
      }
      return {
        totalLeads,
        unassignedLeads,
        assignedLeads,
        activeLeads,
        followUpsDueToday,
        overdueFollowUps,
        wonLeads,
        lostLeads,
        leadsByStage,
        leadsByPriority
      };
    } catch {
      return {
        totalLeads: 0,
        unassignedLeads: 0,
        assignedLeads: 0,
        activeLeads: 0,
        followUpsDueToday: 0,
        overdueFollowUps: 0,
        wonLeads: 0,
        lostLeads: 0,
        leadsByStage: {},
        leadsByPriority: {}
      };
    }
  }
  async getPerformance(userId, role) {
    let userQuery = {
      role: import_mongoose28.default.trusted({ $in: ["EXECUTIVE", "FIELD_EXECUTIVE", "ADMIN"] }),
      status: "ACTIVE"
    };
    if (role === "LEAD_EXECUTIVE_MANAGER" && userId && import_mongoose28.Types.ObjectId.isValid(userId)) {
      userQuery = {
        managerId: new import_mongoose28.Types.ObjectId(userId),
        role: "FIELD_EXECUTIVE",
        status: "ACTIVE"
      };
    }
    const executives = await UserModel.find(userQuery).sort({ displayName: 1 }).lean().exec();
    const now = /* @__PURE__ */ new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Promise.all(
      executives.map(async (exec) => {
        const execId = exec._id;
        const [
          assignedLeads,
          activeLeads,
          contactedLeads,
          visitsCount,
          followUpsCompleted,
          overdueFollowUps,
          proposalsCount,
          wonLeads,
          lostLeads,
          wonDocs
        ] = await Promise.all([
          SavedLeadModel.countDocuments({ assignedToUserId: execId }).exec(),
          SavedLeadModel.countDocuments({
            assignedToUserId: execId,
            status: import_mongoose28.default.trusted({
              $in: ["NEW", "CONTACTED", "INTERESTED", "FOLLOW_UP", "PROPOSAL", "OPEN", "ACTIVE"]
            })
          }).exec(),
          SavedLeadModel.countDocuments({
            assignedToUserId: execId,
            lastContactedAt: import_mongoose28.default.trusted({ $ne: null })
          }).exec(),
          LeadVisitModel.countDocuments({ executiveUserId: execId }).exec(),
          LeadFollowUpModel.countDocuments({
            assignedToUserId: execId,
            status: "COMPLETED"
          }).exec(),
          LeadFollowUpModel.countDocuments({
            assignedToUserId: execId,
            status: "PENDING",
            dueAt: { $lt: startOfToday }
          }).exec(),
          SavedLeadModel.countDocuments({
            assignedToUserId: execId,
            stage: import_mongoose28.default.trusted({ $in: ["PROPOSAL", "NEGOTIATION"] })
          }).exec(),
          SavedLeadModel.countDocuments({ assignedToUserId: execId, stage: "WON" }).exec(),
          SavedLeadModel.countDocuments({ assignedToUserId: execId, stage: "LOST" }).exec(),
          SavedLeadModel.find({ assignedToUserId: execId, stage: "WON" }).select("estimatedValue").lean().exec()
        ]);
        const finishedDeals = wonLeads + lostLeads;
        const winRate = finishedDeals > 0 ? Math.round(wonLeads / finishedDeals * 100) : 0;
        const estimatedWonValue = wonDocs.reduce((acc, doc) => acc + (doc.estimatedValue ?? 0), 0);
        return {
          executiveId: execId.toString(),
          executiveName: exec.displayName,
          executiveEmail: exec.email,
          assignedLeads,
          activeLeads,
          contactedLeads,
          visitsCount,
          followUpsCompleted,
          overdueFollowUps,
          proposalsCount,
          wonLeads,
          lostLeads,
          winRate,
          estimatedWonValue
        };
      })
    );
  }
  async getExecutives(actorId, actorRole) {
    const userQuery = { status: "ACTIVE" };
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && actorId && import_mongoose28.Types.ObjectId.isValid(actorId)) {
      userQuery.role = "FIELD_EXECUTIVE";
      userQuery.managerId = new import_mongoose28.Types.ObjectId(actorId);
    } else {
      userQuery.role = import_mongoose28.default.trusted({
        $in: ["EXECUTIVE", "FIELD_EXECUTIVE", "LEAD_EXECUTIVE_MANAGER", "ADMIN"]
      });
    }
    const users = await UserModel.find(userQuery).sort({ displayName: 1 }).lean().exec();
    const counts = users.length ? await SavedLeadModel.aggregate([
      {
        $match: {
          assignedToUserId: import_mongoose28.default.trusted({ $in: users.map((u) => u._id) }),
          status: import_mongoose28.default.trusted({ $nin: ["WON", "LOST", "CLOSED", "ARCHIVED"] })
        }
      },
      { $group: { _id: "$assignedToUserId", count: { $sum: 1 } } }
    ]).exec() : [];
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
    return users.map((u) => ({
      id: u._id.toString(),
      displayName: u.displayName,
      email: u.email,
      role: u.role,
      activeLeads: countMap.get(u._id.toString()) ?? 0
    }));
  }
  async addNote(userId, id, body) {
    await this.assertLead(userId, id);
    await LeadNoteModel.create({ savedLeadId: id, userId, body });
    await LeadActivityModel.create({
      savedLeadId: id,
      userId,
      activityType: "NOTE",
      title: "Added a note",
      description: body,
      occurredAt: /* @__PURE__ */ new Date()
    });
    await SavedLeadModel.updateOne({ _id: id }, { $set: { lastActivityAt: /* @__PURE__ */ new Date() } });
  }
  async addTag(userId, id, name) {
    await this.assertLead(userId, id);
    await LeadTagModel.findOneAndUpdate(
      { savedLeadId: id, name },
      { $setOnInsert: { savedLeadId: id, userId, name } },
      { upsert: true }
    );
    await SavedLeadModel.updateOne({ _id: id }, { $set: { lastActivityAt: /* @__PURE__ */ new Date() } });
  }
  async delete(userId, id) {
    const lead = await SavedLeadModel.findOne({ _id: id }).lean().exec();
    if (!lead) throw new AppError(404, "RESOURCE_NOT_FOUND", "Saved lead not found.");
    if (lead.userId.toString() !== userId)
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "Cannot delete this lead.");
    await Promise.all([
      SavedLeadModel.deleteOne({ _id: id }),
      LeadNoteModel.deleteMany({ savedLeadId: id }),
      LeadTagModel.deleteMany({ savedLeadId: id }),
      LeadActivityModel.deleteMany({ savedLeadId: id }),
      LeadVisitModel.deleteMany({ savedLeadId: id }),
      LeadAssignmentModel.deleteMany({ savedLeadId: id }),
      LeadFollowUpModel.deleteMany({ savedLeadId: id })
    ]);
  }
  async findLeadWithAuth(userId, role, id) {
    const lead = await SavedLeadModel.findById(id).lean().exec();
    if (!lead) throw new AppError(404, "RESOURCE_NOT_FOUND", "Saved lead not found.");
    if (role === "ADMIN") return lead;
    if (role === "LEAD_EXECUTIVE_MANAGER") {
      if (!lead.assignedToUserId || lead.userId.toString() === userId || lead.assignedToUserId.toString() === userId || lead.assignedByUserId?.toString() === userId || lead.assignedManagerId?.toString() === userId) {
        return lead;
      }
      const subExecutives = await UserModel.find({ managerId: new import_mongoose28.Types.ObjectId(userId) }).select("_id").lean().exec();
      const subExecIds = new Set(subExecutives.map((e) => e._id.toString()));
      if (lead.assignedToUserId && subExecIds.has(lead.assignedToUserId.toString())) return lead;
      if (subExecIds.has(lead.userId.toString())) return lead;
      throw new AppError(403, "FORBIDDEN", "Access denied to this lead.");
    }
    if (role === "FIELD_EXECUTIVE" || role === "EXECUTIVE") {
      if (lead.assignedToUserId?.toString() === userId || lead.userId.toString() === userId || !lead.assignedToUserId) {
        return lead;
      }
      throw new AppError(403, "FORBIDDEN", "Access denied to this lead.");
    }
    if (lead.userId.toString() !== userId) {
      throw new AppError(403, "FORBIDDEN", "Access denied to this lead.");
    }
    return lead;
  }
  async assertLead(userId, id) {
    this.assertValidId(id);
    const lead = await SavedLeadModel.findOne({ _id: id }).lean().exec();
    if (!lead) throw new AppError(404, "RESOURCE_NOT_FOUND", "Saved lead not found.");
    const user = await UserModel.findById(userId).lean().exec();
    if (user?.role === "ADMIN") return;
    if (lead.userId.toString() === userId) return;
    if (lead.assignedToUserId && lead.assignedToUserId.toString() === userId) return;
    if (lead.assignedManagerId && lead.assignedManagerId.toString() === userId) return;
    throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "Access denied.");
  }
  assertValidId(id) {
    if (!import_mongoose28.Types.ObjectId.isValid(id))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Invalid resource identifier.");
  }
  serialize(lead, notes, tags) {
    return {
      id: lead._id.toString(),
      business: import_contracts4.businessResultSchema.parse(lead.businessSnapshot),
      status: lead.status ?? "NEW",
      stage: lead.stage ?? "NEW",
      priority: lead.priority ?? "MEDIUM",
      source: lead.source ?? "manual",
      locationSource: lead.locationSource ?? "manual_pin",
      assignedPerson: lead.assignedPerson ?? lead.assignedToName ?? null,
      assignedToUserId: lead.assignedToUserId?.toString() ?? null,
      assignedToName: lead.assignedToName ?? null,
      assignedToEmail: lead.assignedToEmail ?? null,
      assignedManagerId: lead.assignedManagerId?.toString() ?? null,
      assignedManagerName: lead.assignedManagerName ?? null,
      approvalStatus: lead.approvalStatus ?? "NONE",
      approvedAt: lead.approvedAt?.toISOString() ?? null,
      approvedByUserId: lead.approvedByUserId?.toString() ?? null,
      approvedByName: lead.approvedByName ?? null,
      managerReviewNotes: lead.managerReviewNotes ?? null,
      assignedByUserId: lead.assignedByUserId?.toString() ?? null,
      assignedByName: lead.assignedByName ?? null,
      assignedAt: lead.assignedAt?.toISOString() ?? null,
      createdByUserId: lead.createdByUserId?.toString() ?? null,
      createdByName: lead.createdByName ?? null,
      followUpAt: lead.followUpAt?.toISOString() ?? null,
      nextFollowUpAt: lead.nextFollowUpAt?.toISOString() ?? null,
      lastActivityAt: lead.lastActivityAt?.toISOString() ?? null,
      lastContactedAt: lead.lastContactedAt?.toISOString() ?? null,
      estimatedValue: lead.estimatedValue ?? null,
      notes: notes.map((note) => ({
        id: note._id.toString(),
        body: note.body,
        createdAt: note.createdAt.toISOString()
      })),
      tags: tags.map((tag) => ({ id: tag._id.toString(), name: tag.name })),
      createdAt: lead.createdAt instanceof Date ? lead.createdAt.toISOString() : typeof lead.createdAt === "string" && lead.createdAt.trim() ? lead.createdAt : lead.updatedAt instanceof Date ? lead.updatedAt.toISOString() : (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};

// src/modules/leads/lead.routes.ts
var noteSchema = import_zod5.z.object({ body: import_zod5.z.string().trim().min(1).max(1e4) });
var tagSchema = import_zod5.z.object({ name: import_zod5.z.string().trim().min(1).max(50) });
var idSchema = import_zod5.z.string().min(1).max(100);
function createLeadRouter(authService, injectedService) {
  const service = injectedService ?? new LeadService();
  const workService = service;
  const router = (0, import_express5.Router)();
  router.use(createRequireAuth(authService));
  router.get(
    "/overview",
    async (request, response) => response.json(await service.getOverviewStats(request.authUser.id, request.authUser.role))
  );
  router.get(
    "/performance",
    async (request, response) => response.json({
      performance: await service.getPerformance(request.authUser.id, request.authUser.role)
    })
  );
  router.get(
    "/executives",
    async (request, response) => response.json({
      executives: await service.getExecutives(request.authUser?.id, request.authUser?.role)
    })
  );
  router.get("/activity", async (request, response) => {
    const filters = {
      executiveId: typeof request.query.executiveId === "string" ? request.query.executiveId : void 0,
      type: typeof request.query.type === "string" ? request.query.type : void 0,
      limit: typeof request.query.limit === "string" ? parseInt(request.query.limit, 10) : void 0
    };
    response.json({
      activities: await service.getActivities(
        request.authUser.id,
        request.authUser.role,
        void 0,
        filters
      )
    });
  });
  router.get("/visits", async (request, response) => {
    const filters = {
      executiveId: typeof request.query.executiveId === "string" ? request.query.executiveId : void 0,
      outcome: typeof request.query.outcome === "string" ? request.query.outcome : void 0
    };
    response.json({
      visits: await service.getVisits(
        request.authUser.id,
        request.authUser.role,
        void 0,
        filters
      )
    });
  });
  router.get("/followups", async (request, response) => {
    const filter = typeof request.query.filter === "string" && ["today", "upcoming", "overdue", "completed", "all"].includes(request.query.filter) ? request.query.filter : "all";
    const leadId = typeof request.query.leadId === "string" ? request.query.leadId : void 0;
    const executiveId = typeof request.query.executiveId === "string" ? request.query.executiveId : void 0;
    response.json({
      followUps: await service.getFollowUps(
        request.authUser.id,
        request.authUser.role,
        filter,
        leadId,
        executiveId
      )
    });
  });
  router.get("/work-assignments", async (request, response) => {
    response.json({
      workAssignments: await workService.listWorkAssignments(
        request.authUser.id,
        request.authUser.role,
        {
          ...typeof request.query.leadId === "string" ? { leadId: request.query.leadId } : {},
          ...typeof request.query.status === "string" ? { status: request.query.status } : {},
          ...typeof request.query.assignedToUserId === "string" ? { assignedToUserId: request.query.assignedToUserId } : {}
        }
      )
    });
  });
  router.post(
    "/work-assignments",
    requireCsrf,
    validateBody(import_contracts5.createWorkAssignmentRequestSchema),
    async (request, response) => response.status(201).json({
      workAssignment: await workService.createWorkAssignment(
        request.authUser.id,
        request.authUser.role,
        import_contracts5.createWorkAssignmentRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.patch(
    "/work-assignments/:id",
    requireCsrf,
    validateBody(import_contracts5.updateWorkAssignmentRequestSchema),
    async (request, response) => response.json({
      workAssignment: await workService.updateWorkAssignment(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id),
        import_contracts5.updateWorkAssignmentRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.post(
    "/followups",
    requireCsrf,
    validateBody(import_contracts5.createLeadFollowUpRequestSchema),
    async (request, response) => {
      const followUp = await service.createFollowUp(
        request.authUser.id,
        request.authUser.role,
        import_contracts5.createLeadFollowUpRequestSchema.parse(request.validatedBody)
      );
      response.status(201).json({ followUp });
    }
  );
  router.patch(
    "/followups/:id",
    requireCsrf,
    validateBody(import_contracts5.updateLeadFollowUpRequestSchema),
    async (request, response) => {
      const followUp = await service.updateFollowUp(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id),
        import_contracts5.updateLeadFollowUpRequestSchema.parse(request.validatedBody)
      );
      response.json({ followUp });
    }
  );
  router.post("/followups/:id/complete", requireCsrf, async (request, response) => {
    await service.completeFollowUp(
      request.authUser.id,
      request.authUser.role,
      idSchema.parse(request.params.id)
    );
    response.status(200).json({ status: "completed" });
  });
  router.post("/followups/:id/cancel", requireCsrf, async (request, response) => {
    await service.cancelFollowUp(
      request.authUser.id,
      request.authUser.role,
      idSchema.parse(request.params.id)
    );
    response.status(200).json({ status: "cancelled" });
  });
  router.get("/", async (request, response) => {
    const filters = {
      executiveId: typeof request.query.executiveId === "string" ? request.query.executiveId : void 0,
      status: typeof request.query.status === "string" ? request.query.status : void 0,
      stage: typeof request.query.stage === "string" ? request.query.stage : void 0,
      priority: typeof request.query.priority === "string" ? request.query.priority : void 0,
      search: typeof request.query.search === "string" ? request.query.search : void 0,
      scope: typeof request.query.scope === "string" && ["all", "assigned", "unassigned", "mine"].includes(request.query.scope) ? request.query.scope : void 0
    };
    response.json({
      leads: await service.list(request.authUser.id, request.authUser.role, filters)
    });
  });
  router.get(
    "/:id",
    async (request, response) => response.json({
      lead: await service.get(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id)
      )
    })
  );
  router.post(
    "/check-duplicate",
    requireCsrf,
    validateBody(import_contracts5.checkLeadDuplicateRequestSchema),
    async (request, response) => response.json(
      await service.checkDuplicates(import_contracts5.checkLeadDuplicateRequestSchema.parse(request.validatedBody))
    )
  );
  router.post(
    "/manual",
    requireCsrf,
    validateBody(import_contracts5.createManualLeadRequestSchema),
    async (request, response) => response.status(201).json({
      lead: await service.createManual(
        request.authUser.id,
        request.authUser.role,
        import_contracts5.createManualLeadRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.post(
    "/",
    requireCsrf,
    validateBody(import_contracts5.saveLeadRequestSchema),
    async (request, response) => response.status(201).json({
      lead: await service.create(
        request.authUser.id,
        import_contracts5.saveLeadRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.patch(
    "/:id",
    requireCsrf,
    validateBody(import_contracts5.updateLeadRequestSchema),
    async (request, response) => response.json({
      lead: await service.update(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id),
        import_contracts5.updateLeadRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.post(
    "/:id/assign",
    requireCsrf,
    validateBody(import_contracts5.assignLeadRequestSchema),
    async (request, response) => response.json({
      lead: await service.assign(
        request.authUser.id,
        idSchema.parse(request.params.id),
        import_contracts5.assignLeadRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.post(
    "/:id/reassign",
    requireCsrf,
    validateBody(import_contracts5.assignLeadRequestSchema),
    async (request, response) => response.json({
      lead: await service.assign(
        request.authUser.id,
        idSchema.parse(request.params.id),
        import_contracts5.assignLeadRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.post(
    "/:id/approve",
    requireCsrf,
    validateBody(import_contracts5.approveLeadWorkRequestSchema.partial()),
    async (request, response) => response.json({
      lead: await service.approveWork(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id),
        request.validatedBody?.note
      )
    })
  );
  router.post(
    "/:id/reject",
    requireCsrf,
    validateBody(import_contracts5.rejectLeadWorkRequestSchema),
    async (request, response) => response.json({
      lead: await service.rejectWork(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id),
        request.validatedBody.reason
      )
    })
  );
  router.get(
    "/:id/activities",
    async (request, response) => response.json({
      activities: await service.getActivities(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id)
      )
    })
  );
  router.post(
    "/:id/activities",
    requireCsrf,
    validateBody(import_contracts5.createLeadActivityRequestSchema),
    async (request, response) => response.status(201).json({
      activity: await service.recordActivity(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id),
        import_contracts5.createLeadActivityRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.get(
    "/:id/visits",
    async (request, response) => response.json({
      visits: await service.getVisits(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id)
      )
    })
  );
  router.post(
    "/:id/visits",
    requireCsrf,
    validateBody(import_contracts5.recordLeadVisitRequestSchema),
    async (request, response) => response.status(201).json({
      visit: await service.recordVisit(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id),
        import_contracts5.recordLeadVisitRequestSchema.parse(request.validatedBody)
      )
    })
  );
  router.get(
    "/:id/assignments",
    async (request, response) => response.json({
      assignments: await service.getAssignments(
        request.authUser.id,
        request.authUser.role,
        idSchema.parse(request.params.id)
      )
    })
  );
  router.get(
    "/:id/followups",
    async (request, response) => response.json({
      followUps: await service.getFollowUps(
        request.authUser.id,
        request.authUser.role,
        "all",
        idSchema.parse(request.params.id)
      )
    })
  );
  router.post("/:id/notes", requireCsrf, validateBody(noteSchema), async (request, response) => {
    await service.addNote(
      request.authUser.id,
      idSchema.parse(request.params.id),
      noteSchema.parse(request.validatedBody).body
    );
    response.status(201).json({ status: "created" });
  });
  router.post("/:id/tags", requireCsrf, validateBody(tagSchema), async (request, response) => {
    await service.addTag(
      request.authUser.id,
      idSchema.parse(request.params.id),
      tagSchema.parse(request.validatedBody).name
    );
    response.status(201).json({ status: "created" });
  });
  router.delete("/:id", requireCsrf, async (request, response) => {
    await service.delete(request.authUser.id, idSchema.parse(request.params.id));
    response.status(204).end();
  });
  return router;
}

// src/modules/exports/export.routes.ts
var import_contracts7 = require("@leadsphere/contracts");
var import_express6 = require("express");
var import_express_rate_limit4 = require("express-rate-limit");
var import_zod6 = require("zod");

// src/modules/exports/export.service.ts
var import_contracts6 = require("@leadsphere/contracts");
var import_exceljs = __toESM(require("exceljs"), 1);
var import_mongoose29 = __toESM(require("mongoose"), 1);

// src/modules/exports/export-policy.service.ts
var osmExportColumns = [
  "Category",
  "Type",
  "Scale",
  "Business Name",
  "Phone",
  "Mobile",
  "Email",
  "Website",
  "Full Address",
  "Locality",
  "City",
  "District",
  "State",
  "Pincode",
  "Country",
  "Opening Hours",
  "Latitude",
  "Longitude",
  "Distance KM",
  "Lead Score",
  "Data Quality",
  "CRM Status",
  "Notes",
  "Tags",
  "Source",
  "Provider ID",
  "Search Location",
  "Search Radius KM",
  "Search Date"
];
var ExportPolicyService = class {
  allowedColumnsFor(businesses) {
    const providers = new Set(businesses.map((business) => business.provider));
    for (const provider of providers) this.assertProviderExportAllowed(provider);
    return [...osmExportColumns];
  }
  assertProviderExportAllowed(provider) {
    if (provider === "OPENSTREETMAP" || provider === "GOOGLE") return;
    throw new AppError(
      403,
      "EXPORT_PROVIDER_RESTRICTED",
      "Export of Google-derived business content is disabled pending provider-policy review."
    );
  }
};

// src/modules/exports/export.service.ts
var xlsxMimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "location";
}
async function buildLeadWorkbook(rows, locationName, searchDate) {
  const workbook = new import_exceljs.default.Workbook();
  workbook.creator = "LeadSphere";
  workbook.created = /* @__PURE__ */ new Date();
  workbook.subject = "Business leads export";
  const sheet = workbook.addWorksheet("Leads", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "Category", key: "Category", width: 20 },
    { header: "Type", key: "Type", width: 20 },
    { header: "Scale", key: "Scale", width: 14 },
    { header: "Business Name", key: "Business Name", width: 30 },
    { header: "Phone", key: "Phone", width: 18 },
    { header: "Mobile", key: "Mobile", width: 18 },
    { header: "Email", key: "Email", width: 28 },
    { header: "Website", key: "Website", width: 32 },
    { header: "Full Address", key: "Full Address", width: 40 },
    { header: "Locality", key: "Locality", width: 22 },
    { header: "City", key: "City", width: 20 },
    { header: "District", key: "District", width: 20 },
    { header: "State", key: "State", width: 20 },
    { header: "Pincode", key: "Pincode", width: 12 },
    { header: "Country", key: "Country", width: 18 },
    { header: "Opening Hours", key: "Opening Hours", width: 24 },
    { header: "Latitude", key: "Latitude", width: 13 },
    { header: "Longitude", key: "Longitude", width: 13 },
    { header: "Distance KM", key: "Distance KM", width: 14 },
    { header: "Lead Score", key: "Lead Score", width: 12 },
    { header: "Data Quality", key: "Data Quality", width: 14 },
    { header: "CRM Status", key: "CRM Status", width: 14 },
    { header: "Notes", key: "Notes", width: 32 },
    { header: "Tags", key: "Tags", width: 24 },
    { header: "Source", key: "Source", width: 18 },
    { header: "Provider ID", key: "Provider ID", width: 22 },
    { header: "Search Location", key: "Search Location", width: 35 },
    { header: "Search Radius KM", key: "Search Radius KM", width: 17 },
    { header: "Search Date", key: "Search Date", width: 14 }
  ];
  for (const { business, crmStatus, notes, tags } of rows) {
    sheet.addRow({
      Category: business.category,
      Type: business.type,
      Scale: business.scale,
      "Business Name": business.name,
      Phone: business.phone ?? "Not listed",
      Mobile: business.mobile ?? "Not listed",
      Email: business.email ?? "Not listed",
      Website: business.website ?? "No website listed",
      "Full Address": business.address.fullAddress ?? "Partial address",
      Locality: business.address.locality ?? "Not listed",
      City: business.address.city ?? "Not listed",
      District: business.address.district ?? "Not listed",
      State: business.address.state ?? "Not listed",
      Pincode: business.address.pincode ?? "Not listed",
      Country: business.address.country ?? "Not listed",
      "Opening Hours": business.openingHours ?? "Not listed",
      Latitude: business.latitude,
      Longitude: business.longitude,
      "Distance KM": business.distanceMeters / 1e3,
      "Lead Score": business.leadScore,
      "Data Quality": business.dataQuality,
      "CRM Status": crmStatus,
      Notes: notes,
      Tags: tags,
      Source: business.source,
      "Provider ID": business.providerId,
      "Search Location": locationName,
      "Search Radius KM": business.searchRadiusMeters / 1e3,
      "Search Date": searchDate
    });
  }
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" }
  };
  sheet.autoFilter = { from: "A1", to: "AC1" };
  sheet.getColumn("Distance KM").numFmt = "0.00";
  sheet.getColumn("Latitude").numFmt = "0.000000";
  sheet.getColumn("Longitude").numFmt = "0.000000";
  const licence = workbook.addWorksheet("Export Information");
  licence.getColumn(1).width = 100;
  licence.addRow(["Generated by LeadSphere"]);
  licence.getCell("A1").font = { bold: true };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
var ExportService = class {
  constructor(policy = new ExportPolicyService()) {
    this.policy = policy;
  }
  async createXlsx(userId, input) {
    if (!import_mongoose29.Types.ObjectId.isValid(input.searchId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const search = await SearchModel.findOne({ _id: input.searchId, userId }).lean().exec();
    if (!search) throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const query = buildSearchPlaceQuery(input.searchId, {
      page: 1,
      limit: 100,
      ...input.filters
    });
    const inferredCategory = getLeadSphereCategory(search.businessType ?? "");
    const resolvedCategory = !search.category || search.category === "Other" && inferredCategory !== "Other" ? inferredCategory : search.category;
    const resolvedType = (search.businessType ?? "Business").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    const resolvedScale = search.scale ?? "Unknown";
    if (input.filters?.category === resolvedCategory)
      delete query.filter["providerSnapshot.category"];
    if (input.filters?.type === resolvedType) delete query.filter["providerSnapshot.type"];
    if (input.filters?.scale === resolvedScale) delete query.filter["providerSnapshot.scale"];
    if (input.providerIds?.length)
      query.filter.providerPlaceId = import_mongoose29.default.trusted({ $in: input.providerIds });
    const documents = await SearchPlaceModel.find(query.filter).sort(query.sort).limit(100).lean().exec();
    const businesses = documents.map((document) => {
      const business = import_contracts6.businessResultSchema.parse({
        ...document.providerSnapshot,
        distanceMeters: document.distanceMeters,
        leadScore: document.leadScore
      });
      return import_contracts6.businessResultSchema.parse({
        ...business,
        category: resolvedCategory,
        type: business.type === "Business" ? resolvedType : business.type,
        scale: resolvedScale ?? business.scale,
        searchLocation: search.locationName,
        searchRadiusMeters: search.radiusMeters,
        searchDate: search.createdAt.toISOString(),
        dataQuality: calculateDataQuality(business)
      });
    });
    if (businesses.length === 0)
      throw new AppError(400, "NO_EXPORT_RESULTS", "No businesses match this export.");
    const filename = `leads-${slug(resolvedCategory)}-${slug(resolvedType)}-${slug(resolvedScale)}-${slug(search.locationName.split(",")[0] ?? search.locationName)}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx`;
    const expiresAt = new Date(Date.now() + env.EXPORT_FILE_TTL_HOURS * 60 * 60 * 1e3);
    const exportId = new import_mongoose29.Types.ObjectId();
    await ExportJobModel.create({
      _id: exportId,
      userId,
      searchId: input.searchId,
      status: "PROCESSING",
      selectionMode: input.providerIds?.length ? "SELECTED" : "FILTERED",
      allowedColumns: [],
      fileName: filename,
      mimeType: xlsxMimeType,
      expiresAt
    });
    try {
      const allowedColumns = this.policy.allowedColumnsFor(businesses);
      const rows = await this.withCrmData(userId, businesses);
      const buffer = await buildLeadWorkbook(
        rows,
        search.locationName,
        search.createdAt.toISOString().slice(0, 10)
      );
      await ExportJobModel.findByIdAndUpdate(exportId, {
        status: "COMPLETED",
        allowedColumns,
        recordCount: businesses.length,
        fileData: buffer,
        completedAt: /* @__PURE__ */ new Date()
      }).exec();
      return { id: exportId.toString(), buffer, filename, mimeType: xlsxMimeType };
    } catch (error) {
      const errorCode = error instanceof AppError ? error.code : "XLSX_GENERATION_FAILED";
      await ExportJobModel.findByIdAndUpdate(exportId, {
        status: "FAILED",
        errorCode
      }).exec();
      if (error instanceof AppError) throw error;
      throw new AppError(500, "XLSX_GENERATION_FAILED", "The Excel file could not be generated.", {
        cause: error instanceof Error ? error.message : "unknown"
      });
    }
  }
  async list(userId) {
    const jobs = await ExportJobModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean().exec();
    return jobs.map((job) => this.serialize(job));
  }
  async get(userId, id) {
    this.assertValidId(id);
    const job = await ExportJobModel.findOne({ _id: id, userId }).lean().exec();
    if (!job) throw new AppError(404, "RESOURCE_NOT_FOUND", "Export not found.");
    return this.serialize(job);
  }
  async download(userId, id) {
    this.assertValidId(id);
    const job = await ExportJobModel.findOne({ _id: id, userId }).select("+fileData").lean().exec();
    if (!job) throw new AppError(404, "RESOURCE_NOT_FOUND", "Export not found.");
    if (job.expiresAt && job.expiresAt.getTime() <= Date.now()) {
      await ExportJobModel.updateOne({ _id: id, userId }, { status: "EXPIRED" }).exec();
      throw new AppError(410, "EXPORT_EXPIRED", "This export has expired. Generate a new file.");
    }
    if (job.status !== "COMPLETED" || !job.fileData || !job.fileName)
      throw new AppError(409, "EXPORT_NOT_READY", "This export is not available for download.");
    return {
      buffer: Buffer.from(job.fileData.buffer),
      filename: job.fileName,
      mimeType: job.mimeType ?? xlsxMimeType
    };
  }
  async withCrmData(userId, businesses) {
    const identities = businesses.map((business) => ({
      provider: business.provider,
      providerPlaceId: business.providerId
    }));
    const leads = await SavedLeadModel.find({ userId, $or: identities }).lean().exec();
    const [notes, tags] = leads.length ? await Promise.all([
      LeadNoteModel.find({
        userId,
        $or: leads.map((lead) => ({ savedLeadId: lead._id }))
      }).sort({ createdAt: -1 }).lean().exec(),
      LeadTagModel.find({ userId, $or: leads.map((lead) => ({ savedLeadId: lead._id })) }).lean().exec()
    ]) : [[], []];
    const leadsByIdentity = new Map(
      leads.map((lead) => [`${lead.provider}:${lead.providerPlaceId}`, lead])
    );
    return businesses.map((business) => {
      const lead = leadsByIdentity.get(`${business.provider}:${business.providerId}`);
      return {
        business,
        crmStatus: lead?.status ?? "NEW",
        notes: lead ? notes.filter((note) => note.savedLeadId.toString() === lead._id.toString()).map((note) => note.body).join("\n") : "",
        tags: lead ? tags.filter((tag) => tag.savedLeadId.toString() === lead._id.toString()).map((tag) => tag.name).join(", ") : ""
      };
    });
  }
  assertValidId(id) {
    if (!import_mongoose29.Types.ObjectId.isValid(id))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Export not found.");
  }
  serialize(job) {
    const expiresAt = job.expiresAt ?? null;
    return {
      id: job._id.toString(),
      searchId: job.searchId?.toString() ?? null,
      status: job.status,
      selectionMode: job.selectionMode,
      recordCount: job.recordCount,
      fileName: job.fileName ?? null,
      createdAt: job.createdAt.toISOString(),
      completedAt: job.completedAt?.toISOString() ?? null,
      expiresAt: expiresAt?.toISOString() ?? null,
      errorCode: job.errorCode ?? null,
      downloadable: job.status === "COMPLETED" && Boolean(job.fileName) && (!expiresAt || expiresAt > /* @__PURE__ */ new Date())
    };
  }
};

// src/modules/exports/export.routes.ts
var idSchema2 = import_zod6.z.string().min(1).max(100);
function sendDownload(response, result) {
  response.setHeader("content-type", result.mimeType);
  response.setHeader("content-disposition", `attachment; filename="${result.filename}"`);
  response.setHeader("cache-control", "private, no-store");
  response.send(result.buffer);
}
function createExportRouter(authService, injectedService) {
  const service = injectedService ?? new ExportService();
  const router = (0, import_express6.Router)();
  router.use(createRequireAuth(authService));
  router.get(
    "/",
    async (request, response) => response.json({ exports: await service.list(request.authUser.id) })
  );
  router.get("/:id/download", async (request, response) => {
    const result = await service.download(request.authUser.id, idSchema2.parse(request.params.id));
    sendDownload(response, result);
  });
  router.get(
    "/:id",
    async (request, response) => response.json({
      export: await service.get(request.authUser.id, idSchema2.parse(request.params.id))
    })
  );
  router.post(
    "/xlsx",
    (0, import_express_rate_limit4.rateLimit)({
      windowMs: 6e4,
      limit: env.EXPORT_RATE_LIMIT_PER_MINUTE,
      keyGenerator: (request) => request.authUser.id,
      standardHeaders: "draft-8",
      legacyHeaders: false
    }),
    requireCsrf,
    validateBody(import_contracts7.exportRequestSchema),
    async (request, response) => {
      const result = await service.createXlsx(
        request.authUser.id,
        import_contracts7.exportRequestSchema.parse(request.validatedBody)
      );
      response.setHeader("x-export-id", result.id);
      sendDownload(response, result);
    }
  );
  return router;
}

// src/modules/dashboard/dashboard.routes.ts
var import_express7 = require("express");

// src/modules/dashboard/dashboard.service.ts
var import_mongoose30 = require("mongoose");
var DashboardService = class {
  async summary(userId) {
    const monthStart = /* @__PURE__ */ new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const userSearches = await SearchModel.find({ userId }).select("_id").lean().exec();
    const searchIds = userSearches.map((s) => s._id);
    const [searchesThisMonth, discovery, savedLeads, hotLeads, scaleAggregation] = await Promise.all([
      SearchModel.countDocuments({
        userId,
        createdAt: { $gte: monthStart }
      }).exec(),
      SearchModel.aggregate([
        { $match: { userId: new import_mongoose30.Types.ObjectId(userId) } },
        { $group: { _id: null, total: { $sum: "$uniquePlaces" } } }
      ]).exec(),
      SavedLeadModel.countDocuments({ userId }).exec(),
      SavedLeadModel.countDocuments({
        userId,
        "businessSnapshot.leadScore": { $gte: 80 }
      }).exec(),
      SearchPlaceModel.aggregate([
        { $match: { searchId: { $in: searchIds } } },
        { $group: { _id: "$providerSnapshot.scale", count: { $sum: 1 } } }
      ]).exec()
    ]);
    const scaleBreakdown = { micro: 0, small: 0, medium: 0, large: 0 };
    for (const item of scaleAggregation) {
      const scaleKey = String(item._id || "").toLowerCase();
      if (scaleKey in scaleBreakdown) {
        scaleBreakdown[scaleKey] = item.count;
      }
    }
    return {
      searchesThisMonth,
      businessesDiscovered: discovery[0]?.total ?? 0,
      savedLeads,
      hotLeads,
      scaleBreakdown
    };
  }
};

// src/modules/dashboard/dashboard.routes.ts
function createDashboardRouter(authService, service = new DashboardService()) {
  const router = (0, import_express7.Router)();
  router.use(createRequireAuth(authService));
  router.get("/summary", async (request, response) => {
    response.json(await service.summary(request.authUser.id));
  });
  return router;
}

// src/modules/places/place.routes.ts
var import_contracts9 = require("@leadsphere/contracts");
var import_express8 = require("express");
var import_express_rate_limit5 = require("express-rate-limit");
var import_zod7 = require("zod");

// src/modules/places/place-enrichment.service.ts
var import_contracts8 = require("@leadsphere/contracts");
var import_mongoose31 = __toESM(require("mongoose"), 1);

// src/modules/providers/google/google-places-business.provider.ts
var GooglePlacesBusinessProvider = class {
  name = "GOOGLE";
  get apiKey() {
    const key = env.GOOGLE_MAPS_SERVER_API_KEY || process.env.VITE_GOOGLE_MAPS_BROWSER_KEY;
    if (!key) {
      throw new AppError(
        500,
        "GOOGLE_KEY_MISSING",
        "Google Maps API Key is missing. Set GOOGLE_MAPS_SERVER_API_KEY or VITE_GOOGLE_MAPS_BROWSER_KEY in your .env file."
      );
    }
    return key;
  }
  /**
   * Uses Google Places Text Search API to find businesses matching the exact
   * category and business type the user selected in the Find Leads form.
   *
   * e.g. category="Healthcare", businessType="dentist" → textQuery="dentist"
   *      keyword="laser"           + businessType="dentist" → textQuery="laser dentist"
   */
  async searchNearby(parameters) {
    const businessType = parameters.businessType || parameters.category;
    const humanType = businessType.replaceAll("_", " ");
    const textQuery = parameters.keyword ? `${parameters.keyword} ${humanType}` : humanType;
    const url = "https://places.googleapis.com/v1/places:searchText";
    const payload = {
      textQuery,
      maxResultCount: 20,
      locationBias: {
        circle: {
          center: {
            latitude: parameters.latitude,
            longitude: parameters.longitude
          },
          radius: parameters.radiusMeters
        }
      }
    };
    const headers = {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": this.apiKey,
      "X-Goog-FieldMask": "places.id,places.displayName,places.primaryTypeDisplayName,places.primaryType,places.formattedAddress,places.shortFormattedAddress,places.addressComponents,places.location,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.regularOpeningHours,places.rating,places.userRatingCount"
    };
    try {
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const errorText = await response.text();
        throw new AppError(
          502,
          "GOOGLE_PLACES_ERROR",
          `Google Places API request failed with status ${response.status}: ${errorText}`
        );
      }
      const data = await response.json();
      const places = data.places || [];
      return places.map(
        (place) => this.normalizeGooglePlace(
          place,
          parameters.latitude,
          parameters.longitude,
          parameters.category
        )
      ).filter((result) => result.distanceMeters <= parameters.radiusMeters);
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        502,
        "GOOGLE_PLACES_FETCH_FAILED",
        `Failed to reach Google Places API: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  async getBusinessDetails(providerId) {
    const url = `https://places.googleapis.com/v1/places/${providerId}`;
    const headers = {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": this.apiKey,
      "X-Goog-FieldMask": "id,displayName,primaryTypeDisplayName,primaryType,formattedAddress,shortFormattedAddress,addressComponents,location,nationalPhoneNumber,internationalPhoneNumber,websiteUri,regularOpeningHours,rating,userRatingCount"
    };
    try {
      const response = await fetch(url, { method: "GET", headers });
      if (!response.ok) {
        if (response.status === 404) return null;
        const errorText = await response.text();
        throw new AppError(
          502,
          "GOOGLE_PLACES_ERROR",
          `Google Place Details request failed with status ${response.status}: ${errorText}`
        );
      }
      const place = await response.json();
      return this.normalizeGooglePlace(
        place,
        place.location?.latitude || 0,
        place.location?.longitude || 0,
        place.primaryTypeDisplayName?.text || "Business"
      );
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        502,
        "GOOGLE_PLACES_FETCH_FAILED",
        `Failed to fetch Google Place details: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  normalizeGooglePlace(place, centerLat, centerLng, categoryName) {
    const lat = place.location?.latitude ?? centerLat;
    const lng = place.location?.longitude ?? centerLng;
    const distanceMeters = this.haversineDistance(centerLat, centerLng, lat, lng);
    const phone = place.internationalPhoneNumber || place.nationalPhoneNumber || null;
    const website = place.websiteUri || null;
    const openingHours = place.regularOpeningHours?.weekdayDescriptions?.join("; ") || null;
    const address = this.buildGoogleAddress(place);
    const rawData = {
      name: place.displayName?.text || place.name || "Unnamed Business",
      phone,
      email: null,
      website,
      address,
      latitude: lat,
      longitude: lng,
      category: categoryName,
      type: place.primaryTypeDisplayName?.text || place.primaryType || "Business",
      openingHours
    };
    const reviewCount = place.userRatingCount || 0;
    const rating = place.rating || 0;
    const scale = calculateBusinessScale({ reviewCount, branchCount: 1, employeeCount: 0 });
    const dataQuality = this.calculateQuality(rawData);
    const partialResult = {
      id: `google_${place.id || Math.random().toString(36).substring(2, 9)}`,
      provider: "GOOGLE",
      providerId: place.id || "",
      name: rawData.name,
      category: rawData.category,
      type: rawData.type,
      scale,
      reviewCount,
      rating,
      employeeCount: 0,
      branchCount: 1,
      phone,
      mobile: null,
      website,
      email: null,
      openingHours,
      address,
      latitude: lat,
      longitude: lng,
      distanceMeters: Math.round(distanceMeters),
      dataQuality,
      crmStatus: "NEW",
      notes: "",
      tags: [],
      source: "google_maps",
      searchLocation: "",
      searchRadiusMeters: 0,
      searchDate: (/* @__PURE__ */ new Date()).toISOString()
    };
    const leadScore = calculateLeadScore(partialResult);
    return { ...partialResult, leadScore };
  }
  buildGoogleAddress(place) {
    let street = "";
    let locality = null;
    let city = null;
    let district = null;
    let state = null;
    let pincode = null;
    let country = null;
    if (place.addressComponents) {
      for (const comp of place.addressComponents) {
        const types = comp.types || [];
        if (types.includes("street_number")) street = (comp.longText ?? "") + " " + street;
        if (types.includes("route")) street += comp.longText ?? "";
        if (types.includes("sublocality") || types.includes("neighborhood"))
          locality = comp.longText || null;
        if (types.includes("locality")) city = comp.longText || null;
        if (types.includes("administrative_area_level_2")) district = comp.longText || null;
        if (types.includes("administrative_area_level_1")) state = comp.longText || null;
        if (types.includes("postal_code")) pincode = comp.longText || null;
        if (types.includes("country")) country = comp.longText || null;
      }
    }
    return {
      fullAddress: place.formattedAddress || place.shortFormattedAddress || null,
      locality,
      city,
      district,
      state,
      pincode,
      country
    };
  }
  calculateQuality(business) {
    const fields = [
      business.name.length > 0 && !business.name.startsWith("Unnamed"),
      Boolean(business.phone),
      Boolean(business.email),
      Boolean(business.website),
      Boolean(business.address.fullAddress),
      Number.isFinite(business.latitude) && Number.isFinite(business.longitude),
      Boolean(business.category),
      Boolean(business.type),
      Boolean(business.openingHours)
    ];
    return Math.round(fields.filter(Boolean).length / fields.length * 100);
  }
  haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const phi1 = lat1 * Math.PI / 180;
    const phi2 = lat2 * Math.PI / 180;
    const deltaPhi = (lat2 - lat1) * Math.PI / 180;
    const deltaLambda = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
};

// src/modules/providers/osm/overpass-query.ts
function buildOverpassQuery(input) {
  const mapping = getOsmCategory(input.category);
  if (!mapping) {
    throw new AppError(
      400,
      "UNSUPPORTED_BUSINESS_CATEGORY",
      "Choose a supported business category."
    );
  }
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90 || !Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180 || !Number.isInteger(input.radiusMeters) || input.radiusMeters < 100 || input.radiusMeters > 1e4) {
    throw new AppError(400, "INVALID_SEARCH_AREA", "The search coordinates or radius are invalid.");
  }
  const selector = `["${mapping.key}"="${mapping.value}"](around:${input.radiusMeters},${input.latitude},${input.longitude})`;
  return `[out:json][timeout:${input.timeoutSeconds}];
(
  node${selector};
  way${selector};
  relation${selector};
);
out center tags;`;
}

// src/modules/providers/osm/openstreetmap-business.provider.ts
var temporaryStatuses = /* @__PURE__ */ new Set([429, 502, 503, 504]);
var pendingRequests = /* @__PURE__ */ new Map();
function isRecord2(value) {
  return typeof value === "object" && value !== null;
}
function parseElement(value) {
  if (!isRecord2(value) || !["node", "way", "relation"].includes(String(value.type))) return null;
  if (typeof value.id !== "number") return null;
  const type = value.type;
  const tags = isRecord2(value.tags) ? Object.fromEntries(
    Object.entries(value.tags).filter(
      (entry) => typeof entry[1] === "string"
    )
  ) : void 0;
  const center = isRecord2(value.center) ? {
    ...typeof value.center.lat === "number" ? { lat: value.center.lat } : {},
    ...typeof value.center.lon === "number" ? { lon: value.center.lon } : {}
  } : void 0;
  return {
    type,
    id: value.id,
    ...typeof value.lat === "number" ? { lat: value.lat } : {},
    ...typeof value.lon === "number" ? { lon: value.lon } : {},
    ...center === void 0 ? {} : { center },
    ...tags === void 0 ? {} : { tags }
  };
}
function parseElements(payload) {
  if (!isRecord2(payload) || !Array.isArray(payload.elements)) {
    throw new AppError(
      502,
      "INVALID_OVERPASS_RESPONSE",
      "OpenStreetMap returned an invalid response."
    );
  }
  return payload.elements.map(parseElement).filter((value) => value !== null);
}
function cacheKey(input) {
  return [
    "osm:business",
    input.latitude.toFixed(4),
    input.longitude.toFixed(4),
    input.radiusMeters,
    input.category,
    input.keyword?.trim().toLocaleLowerCase("en-IN") ?? ""
  ].join(":");
}
function delay2(milliseconds) {
  return new Promise((resolve2) => setTimeout(resolve2, milliseconds));
}
var OpenStreetMapBusinessProvider = class {
  constructor(cache = redis, fetcher = fetch, configuration = {
    endpoints: env.overpassApiUrls.length > 0 ? env.overpassApiUrls : [env.OVERPASS_API_URL],
    timeoutMs: env.OVERPASS_TIMEOUT_MS,
    maxRetries: env.OVERPASS_MAX_RETRIES,
    cacheTtlSeconds: env.OSM_SEARCH_CACHE_TTL_SECONDS,
    userAgent: env.OSM_USER_AGENT
  }) {
    this.cache = cache;
    this.fetcher = fetcher;
    this.configuration = configuration;
  }
  name = "OPENSTREETMAP";
  async searchNearby(parameters) {
    const key = cacheKey(parameters);
    const cached = await this.cache.get(key);
    if (cached) return JSON.parse(cached);
    const pending = pendingRequests.get(key);
    if (pending) return pending;
    const request = this.fetchAndNormalize(parameters).finally(() => pendingRequests.delete(key));
    pendingRequests.set(key, request);
    return request;
  }
  async getBusinessDetails(providerId) {
    const match = /^(node|way|relation)\/(\d+)$/.exec(providerId);
    if (!match)
      throw new AppError(400, "INVALID_PROVIDER_ID", "The OpenStreetMap identifier is invalid.");
    const type = match[1];
    const id = Number(match[2]);
    const elements = await this.executeQuery(
      `[out:json][timeout:15];${type}(${id});out center tags;`
    );
    const element = elements[0];
    if (!element) return null;
    const tags = element.tags ?? {};
    const tagEntry = Object.keys(tags).map((key) => ({ key, value: tags[key] })).find(
      ({ key, value }) => Object.values(["amenity", "shop", "office", "tourism", "leisure"]).includes(key) && Boolean(value)
    );
    const mapping = tagEntry ? { key: tagEntry.key, value: tagEntry.value ?? "", label: tagEntry.value ?? "Business" } : { key: "office", value: "company", label: "Business" };
    return normalizeOverpassElement(
      element,
      {
        latitude: element.lat ?? element.center?.lat ?? 0,
        longitude: element.lon ?? element.center?.lon ?? 0
      },
      tagEntry?.value ?? "company",
      mapping
    );
  }
  async fetchAndNormalize(parameters) {
    const mapping = getOsmCategory(parameters.category);
    if (!mapping)
      throw new AppError(
        400,
        "UNSUPPORTED_BUSINESS_CATEGORY",
        "Choose a supported business category."
      );
    const query = buildOverpassQuery({
      ...parameters,
      timeoutSeconds: Math.max(5, Math.floor(this.configuration.timeoutMs / 1e3) - 2)
    });
    const elements = await this.executeQuery(query);
    const unique = /* @__PURE__ */ new Map();
    for (const element of elements) {
      const business = normalizeOverpassElement(
        element,
        parameters,
        parameters.category,
        mapping,
        parameters.scale ?? "Unknown"
      );
      if (business && business.distanceMeters <= parameters.radiusMeters)
        unique.set(business.id, business);
    }
    const keyword = parameters.keyword?.trim().toLocaleLowerCase();
    const results = [...unique.values()].filter((business) => !keyword || business.name.toLocaleLowerCase().includes(keyword)).sort((left, right) => left.distanceMeters - right.distanceMeters);
    await this.cache.set(
      cacheKey(parameters),
      JSON.stringify(results),
      "EX",
      this.configuration.cacheTtlSeconds
    );
    return results;
  }
  async executeQuery(query) {
    let lastError;
    const attempts = Math.max(
      this.configuration.maxRetries + 1,
      this.configuration.endpoints.length
    );
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const endpoint = this.configuration.endpoints[attempt % this.configuration.endpoints.length] ?? env.OVERPASS_API_URL;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.configuration.timeoutMs);
      try {
        const response = await this.fetcher(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
            "user-agent": this.configuration.userAgent
          },
          body: new URLSearchParams({ data: query }),
          signal: controller.signal
        });
        if (!response.ok) {
          if (!temporaryStatuses.has(response.status)) {
            throw new AppError(
              502,
              "OVERPASS_REQUEST_REJECTED",
              "OpenStreetMap rejected the business search request."
            );
          }
          throw new Error(`Temporary Overpass response ${response.status}`);
        }
        return parseElements(await response.json());
      } catch (error) {
        lastError = error;
        if (error instanceof AppError) throw error;
        if (attempt === attempts - 1) break;
        await delay2(attempt === 0 ? 100 : Math.min(1e3, 200 * attempt));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw new AppError(
      503,
      "OVERPASS_TEMPORARILY_BUSY",
      "The OpenStreetMap business service is temporarily busy. Please try again shortly.",
      { cause: lastError instanceof Error ? lastError.message : "unknown" }
    );
  }
};

// src/modules/providers/provider.factory.ts
function createBusinessDataProvider() {
  return env.BUSINESS_DATA_PROVIDER === "google" ? new GooglePlacesBusinessProvider() : new OpenStreetMapBusinessProvider();
}

// src/modules/places/place-enrichment.service.ts
function partitionEnrichmentCandidates(candidates, now) {
  return {
    cached: candidates.filter(
      (candidate) => candidate.detailsFetchedAt && candidate.providerExpiresAt.getTime() > now
    ),
    expired: candidates.filter(
      (candidate) => !candidate.detailsFetchedAt || candidate.providerExpiresAt.getTime() <= now
    )
  };
}
async function mapWithConcurrency(values, concurrency, mapper) {
  const output = new Array(values.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, async () => {
      while (cursor < values.length) {
        const index = cursor;
        cursor += 1;
        const value = values[index];
        if (value !== void 0) output[index] = await mapper(value);
      }
    })
  );
  return output;
}
var PlaceEnrichmentService = class {
  constructor(provider = createBusinessDataProvider()) {
    this.provider = provider;
  }
  async enrich(userId, searchId, providerIds) {
    if (!import_mongoose31.Types.ObjectId.isValid(searchId))
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const ownsSearch = await SearchModel.exists({ _id: searchId, userId });
    if (!ownsSearch) throw new AppError(404, "RESOURCE_NOT_FOUND", "Search not found.");
    const uniqueProviderIds = [...new Set(providerIds)];
    if (uniqueProviderIds.length > env.MAX_ENRICHMENT_PER_SEARCH) {
      throw new AppError(
        400,
        "ENRICHMENT_LIMIT_EXCEEDED",
        `You can enrich at most ${env.MAX_ENRICHMENT_PER_SEARCH} businesses per request.`
      );
    }
    const documents = await SearchPlaceModel.find({
      searchId,
      provider: this.provider.name,
      providerPlaceId: import_mongoose31.default.trusted({ $in: uniqueProviderIds })
    }).lean().exec();
    const byId = new Map(documents.map((document) => [document.providerPlaceId, document]));
    const candidates = uniqueProviderIds.flatMap((providerId) => {
      const candidate = byId.get(providerId);
      return candidate ? [candidate] : [];
    });
    const alreadyEnrichedCount = await SearchPlaceModel.countDocuments({
      searchId,
      provider: this.provider.name,
      detailsFetchedAt: import_mongoose31.default.trusted({ $exists: true, $ne: null })
    }).exec();
    const newCandidateCount = candidates.filter((candidate) => !candidate.detailsFetchedAt).length;
    if (alreadyEnrichedCount + newCandidateCount > env.MAX_ENRICHMENT_PER_SEARCH) {
      throw new AppError(
        400,
        "SEARCH_ENRICHMENT_LIMIT_EXCEEDED",
        `This search can contain at most ${env.MAX_ENRICHMENT_PER_SEARCH} enriched businesses.`
      );
    }
    const now = Date.now();
    const { cached, expired } = partitionEnrichmentCandidates(candidates, now);
    const refreshedResults = await mapWithConcurrency(expired, 3, async (candidate) => {
      try {
        const details = await this.provider.getBusinessDetails(candidate.providerPlaceId);
        await ApiUsageModel.create({
          userId,
          searchId,
          provider: this.provider.name,
          endpoint: "PLACE_DETAILS",
          requestCount: 1,
          estimatedUnits: 1,
          responseStatus: details ? 200 : 404
        });
        if (!details) return null;
        const original = import_contracts8.businessResultSchema.parse(candidate.providerSnapshot);
        const enrichedWithoutScore = {
          ...original,
          name: details.name,
          phone: details.phone,
          mobile: details.mobile,
          email: details.email,
          website: details.website,
          address: details.address,
          openingHours: details.openingHours,
          id: original.id,
          provider: original.provider,
          providerId: original.providerId,
          distanceMeters: original.distanceMeters
        };
        const enriched = import_contracts8.businessResultSchema.parse({
          ...enrichedWithoutScore,
          dataQuality: calculateDataQuality(enrichedWithoutScore),
          leadScore: calculateLeadScore(enrichedWithoutScore)
        });
        const refreshedAt = /* @__PURE__ */ new Date();
        await SearchPlaceModel.updateOne(
          { searchId, provider: this.provider.name, providerPlaceId: candidate.providerPlaceId },
          {
            $set: {
              providerSnapshot: enriched,
              leadScore: enriched.leadScore,
              providerFetchedAt: refreshedAt,
              detailsFetchedAt: refreshedAt,
              providerExpiresAt: new Date(
                refreshedAt.getTime() + env.PROVIDER_DATA_TTL_HOURS * 60 * 60 * 1e3
              )
            }
          }
        ).exec();
        return enriched;
      } catch {
        await ApiUsageModel.create({
          userId,
          searchId,
          provider: this.provider.name,
          endpoint: "PLACE_DETAILS",
          requestCount: 1,
          estimatedUnits: 1,
          responseStatus: 503
        });
        return null;
      }
    });
    const cachedBusinesses = cached.map(
      (candidate) => import_contracts8.businessResultSchema.parse(candidate.providerSnapshot)
    );
    const refreshedBusinesses = refreshedResults.filter(
      (business) => business !== null
    );
    return {
      businesses: [...cachedBusinesses, ...refreshedBusinesses],
      refreshed: refreshedBusinesses.length,
      cached: cachedBusinesses.length,
      missing: uniqueProviderIds.length - cachedBusinesses.length - refreshedBusinesses.length
    };
  }
  async details(userId, searchId, providerId) {
    const result = await this.enrich(userId, searchId, [providerId]);
    const business = result.businesses[0];
    if (!business) throw new AppError(404, "RESOURCE_NOT_FOUND", "Business details not found.");
    return business;
  }
};

// src/modules/places/place.routes.ts
var detailsQuerySchema = import_zod7.z.object({ searchId: import_zod7.z.string().min(1).max(100) });
var providerIdSchema = import_zod7.z.string().min(1).max(200);
function createPlaceRouter(authService, service = new PlaceEnrichmentService()) {
  const router = (0, import_express8.Router)();
  router.use(createRequireAuth(authService));
  const enrichmentLimit = (0, import_express_rate_limit5.rateLimit)({
    windowMs: 6e4,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false
  });
  router.get("/:providerId/details", enrichmentLimit, async (request, response) => {
    const query = detailsQuerySchema.parse(request.query);
    response.json({
      business: await service.details(
        request.authUser.id,
        query.searchId,
        providerIdSchema.parse(request.params.providerId)
      )
    });
  });
  router.post(
    "/enrich",
    enrichmentLimit,
    requireCsrf,
    validateBody(import_contracts9.enrichmentRequestSchema),
    async (request, response) => {
      const input = import_contracts9.enrichmentRequestSchema.parse(request.validatedBody);
      response.json(await service.enrich(request.authUser.id, input.searchId, input.providerIds));
    }
  );
  return router;
}

// src/modules/field-ops/field-ops.routes.ts
var import_contracts10 = require("@leadsphere/contracts");
var import_express9 = require("express");
var import_zod8 = require("zod");
function createFieldOpsRouter(authService) {
  const router = (0, import_express9.Router)();
  const requireAuth = createRequireAuth(authService);
  const service = new FieldOpsService();
  router.post(
    "/users/:id/reset-password",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    validateBody(import_contracts10.resetUserPasswordRequestSchema),
    async (request, response) => {
      await service.resetUserPassword(
        String(request.params.id),
        request.validatedBody.newPassword,
        request.authUser.id,
        request.authUser.role
      );
      response.status(200).json({ success: true, message: "Password updated successfully." });
    }
  );
  router.post(
    "/managers",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN"),
    validateBody(import_contracts10.createManagerRequestSchema),
    async (request, response) => {
      const result = await service.createManager(
        import_contracts10.createManagerRequestSchema.parse(request.body),
        request.authUser.id
      );
      response.status(201).json({ manager: result, rawCode: result.rawCode });
    }
  );
  router.get("/managers", requireAuth, requireRole("ADMIN"), async (_request, response) => {
    const managers = await service.listManagers();
    response.json({ managers });
  });
  router.get("/managers/:id", requireAuth, requireRole("ADMIN"), async (request, response) => {
    const manager = await service.getManager(String(request.params.id));
    response.json({ manager });
  });
  router.post(
    "/teams",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    validateBody(import_contracts10.createTeamRequestSchema),
    async (request, response) => {
      const team = await service.createTeam(
        import_contracts10.createTeamRequestSchema.parse(request.body),
        request.authUser.id,
        request.authUser.role
      );
      response.status(201).json({ team });
    }
  );
  router.get(
    "/teams",
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE", "EXECUTIVE"),
    async (request, response) => {
      const teams = await service.listTeams(request.authUser.id, request.authUser.role);
      response.json({ teams });
    }
  );
  router.patch(
    "/teams/:id",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    validateBody(import_contracts10.updateTeamRequestSchema),
    async (request, response) => {
      const team = await service.updateTeam(
        String(request.params.id),
        import_contracts10.updateTeamRequestSchema.parse(request.body),
        request.authUser.id,
        request.authUser.role
      );
      response.json({ team });
    }
  );
  router.post(
    "/teams/:id/executives",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    validateBody(import_contracts10.createFieldExecutiveRequestSchema),
    async (request, response) => {
      const result = await service.addExecutiveToTeam(
        String(request.params.id),
        import_contracts10.createFieldExecutiveRequestSchema.parse(request.body),
        request.authUser.id,
        request.authUser.role
      );
      response.status(201).json(result);
    }
  );
  router.delete(
    "/teams/:teamId/executives/:userId",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    async (request, response) => {
      await service.removeExecutiveFromTeam(
        String(request.params.teamId),
        String(request.params.userId),
        request.authUser.id,
        request.authUser.role
      );
      response.status(204).send();
    }
  );
  router.get(
    "/executives",
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    async (request, response) => {
      const executives = await service.listExecutives(request.authUser.id, request.authUser.role);
      response.json({ executives });
    }
  );
  router.post(
    "/access-codes",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN"),
    validateBody(import_contracts10.createAccessCodeRequestSchema),
    async (request, response) => {
      const result = await service.createAccessCode(
        import_contracts10.createAccessCodeRequestSchema.parse(request.body),
        request.authUser.id
      );
      response.status(201).json({ accessCode: result });
    }
  );
  router.get("/access-codes", requireAuth, requireRole("ADMIN"), async (_request, response) => {
    const accessCodes = await service.listAccessCodes();
    response.json({ accessCodes });
  });
  router.post(
    "/access-codes/:id/regenerate",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN"),
    async (request, response) => {
      const result = await service.regenerateAccessCode(
        String(request.params.id),
        request.authUser.id
      );
      response.json({ accessCode: result });
    }
  );
  router.patch(
    "/access-codes/:id/set-code",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN"),
    validateBody(import_contracts10.setAccessCodeRequestSchema),
    async (request, response) => {
      const result = await service.setFixedAccessCode(
        String(request.params.id),
        request.validatedBody.accessCode
      );
      response.json({ accessCode: result });
    }
  );
  router.patch(
    "/access-codes/:id",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN"),
    validateBody(import_zod8.z.object({ status: import_zod8.z.enum(["ACTIVE", "REVOKED"]) })),
    async (request, response) => {
      const result = await service.updateAccessCodeStatus(
        String(request.params.id),
        request.validatedBody.status
      );
      response.json({ accessCode: result });
    }
  );
  router.get(
    "/field-visits/stats",
    requireAuth,
    requireRole("USER", "ADMIN", "EXECUTIVE", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE"),
    async (request, response) => {
      const stats = await service.getFieldVisitStats(request.authUser.id, request.authUser.role);
      response.json({ stats });
    }
  );
  router.get(
    "/field-visits/date-stats",
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE", "EXECUTIVE"),
    async (request, response) => {
      const { date, executiveId, teamId } = request.query;
      if (!date) throw new AppError(400, "INVALID_DATE", "date is required.");
      const stats = await service.getDateStats(date, request.authUser.id, request.authUser.role, {
        ...executiveId ? { executiveId } : {},
        ...teamId ? { teamId } : {}
      });
      response.json(stats);
    }
  );
  router.get(
    "/field-visits/month-summary",
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE", "EXECUTIVE"),
    async (request, response) => {
      const { year, month, executiveId, teamId } = request.query;
      const parsedYear = Number(year);
      const parsedMonth = Number(month);
      if (!Number.isInteger(parsedYear) || !Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12)
        throw new AppError(400, "INVALID_MONTH", "Valid year and month are required.");
      const summary = await service.getMonthSummary(
        parsedYear,
        parsedMonth,
        request.authUser.id,
        request.authUser.role,
        {
          ...executiveId ? { executiveId } : {},
          ...teamId ? { teamId } : {}
        }
      );
      response.json(summary);
    }
  );
  router.get(
    "/activity-logs",
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE", "EXECUTIVE"),
    async (request, response) => {
      const { date, executiveId } = request.query;
      if (!date) throw new AppError(400, "INVALID_DATE", "date is required.");
      const logs = await service.listActivityLogs(
        date,
        request.authUser.id,
        request.authUser.role,
        executiveId ? { executiveId } : void 0
      );
      response.json({ logs });
    }
  );
  router.post(
    "/field-visits",
    requireCsrf,
    requireAuth,
    requireRole("USER", "ADMIN", "EXECUTIVE", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE"),
    validateBody(import_contracts10.createFieldVisitRequestSchema),
    async (request, response) => {
      const visit = await service.createFieldVisit(
        import_contracts10.createFieldVisitRequestSchema.parse(request.body),
        request.authUser.id,
        request.authUser.role
      );
      response.status(201).json({ visit });
    }
  );
  router.get(
    "/field-visits",
    requireAuth,
    requireRole("USER", "ADMIN", "EXECUTIVE", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE"),
    async (request, response) => {
      const { status, date, executiveId, managerId, teamId } = request.query;
      const filters = {};
      if (status) filters.status = status;
      if (date) filters.date = date;
      if (executiveId) filters.executiveId = executiveId;
      if (managerId) filters.managerId = managerId;
      if (teamId) filters.teamId = teamId;
      const visits = await service.listFieldVisits(
        request.authUser.id,
        request.authUser.role,
        filters
      );
      response.json({ visits });
    }
  );
  router.get(
    "/field-visits/:id",
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER", "FIELD_EXECUTIVE", "EXECUTIVE"),
    async (request, response) => {
      const visit = await service.getFieldVisit(
        String(request.params.id),
        request.authUser.id,
        request.authUser.role
      );
      response.json({ visit });
    }
  );
  router.post(
    "/field-visits/:id/complete",
    requireCsrf,
    requireAuth,
    requireRole("FIELD_EXECUTIVE"),
    validateBody(import_contracts10.completeFieldVisitRequestSchema),
    async (request, response) => {
      const visit = await service.completeFieldVisit(
        String(request.params.id),
        import_contracts10.completeFieldVisitRequestSchema.parse(request.body),
        request.authUser.id
      );
      response.json({ visit });
    }
  );
  router.post(
    "/field-visits/:id/approve",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    async (request, response) => {
      const visit = await service.approveFieldVisit(
        String(request.params.id),
        request.authUser.id,
        request.authUser.role
      );
      response.json({ visit });
    }
  );
  router.post(
    "/field-visits/:id/cancel",
    requireCsrf,
    requireAuth,
    requireRole("ADMIN", "LEAD_EXECUTIVE_MANAGER"),
    async (request, response) => {
      const visit = await service.cancelFieldVisit(
        String(request.params.id),
        request.authUser.id,
        request.authUser.role
      );
      response.json({ visit });
    }
  );
  return router;
}

// src/app.ts
function createApp(dependencies = {}) {
  const app2 = (0, import_express10.default)();
  const healthService = dependencies.healthService ?? new HealthService();
  const authModule = createAuthModule(dependencies.authService, dependencies.googleOAuth);
  app2.disable("x-powered-by");
  app2.set("etag", false);
  app2.set("trust proxy", 1);
  app2.use(
    (0, import_pino_http.pinoHttp)({
      logger,
      genReqId(request, response) {
        const suppliedId = request.headers["x-request-id"];
        const requestId = typeof suppliedId === "string" && suppliedId.length <= 128 ? suppliedId : (0, import_node_crypto6.randomUUID)();
        response.setHeader("x-request-id", requestId);
        return requestId;
      },
      customProps: (request) => ({ requestId: request.id })
    })
  );
  app2.use((0, import_helmet.default)());
  app2.use(
    (0, import_cors.default)({
      origin(origin, callback) {
        if (origin === void 0 || env.corsAllowedOrigins.includes(origin) || env.NODE_ENV === "development" && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|172\.\d+\.\d+\.\d+)(:\d+)?$/.test(
          origin
        )) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin is not allowed by CORS"));
      },
      credentials: true
    })
  );
  app2.use((0, import_compression.default)());
  app2.use((0, import_cookie_parser.default)());
  app2.use(import_express10.default.json({ limit: "100kb" }));
  app2.use(import_express10.default.urlencoded({ extended: false, limit: "50kb" }));
  app2.get("/", (_req, res) => {
    res.json({
      name: "LeadSphere API",
      version: "1.0.0",
      status: "operational",
      health: "/health",
      docs: "/api/v1",
      app: env.APP_URL
    });
  });
  app2.use(["/api/v1", "/health"], (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    next();
  });
  app2.use(["/api/v1", "/health"], async (_req, _res, next) => {
    try {
      await ensureMongoConnected();
      next();
    } catch (error) {
      next(error);
    }
  });
  app2.use("/health", createHealthRouter(healthService));
  app2.use("/api/v1/auth", authModule.router);
  app2.use(
    "/api/v1/locations",
    createLocationRouter(
      authModule.authService,
      dependencies.locationService ?? new LocationService()
    )
  );
  app2.use(
    "/api/v1/searches",
    createSearchRouter(authModule.authService, dependencies.searchService ?? new SearchService())
  );
  app2.use("/api/v1/leads", createLeadRouter(authModule.authService, dependencies.leadService));
  app2.use(
    "/api/v1/exports",
    createExportRouter(authModule.authService, dependencies.exportService)
  );
  app2.use("/api/v1/dashboard", createDashboardRouter(authModule.authService));
  app2.use(
    "/api/v1/places",
    createPlaceRouter(authModule.authService, dependencies.placeEnrichmentService)
  );
  app2.use("/api/v1/field-ops", createFieldOpsRouter(authModule.authService));
  app2.use(notFoundHandler);
  app2.use(errorHandler);
  return app2;
}
var app = createApp();
var app_default = app;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  createApp
});
