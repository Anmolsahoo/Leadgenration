process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://localhost:27017/leadsphere_test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-longer-than-32-characters';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-longer-than-32-characters';
process.env.LOG_LEVEL = 'silent';
process.env.BUSINESS_DATA_PROVIDER = 'osm';
process.env.GOOGLE_MAPS_SERVER_API_KEY = 'test-google-maps-api-key';
