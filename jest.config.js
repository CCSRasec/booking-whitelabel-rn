module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // O primeiro teste de tela de cada arquivo carrega o React Native inteiro; com cache frio passa de 5 s.
  testTimeout: 30000,
  testMatch: ['<rootDir>/__tests__/**/*.test.ts?(x)'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', 'brands/**/*.ts', '!src/app/**', '!**/*.d.ts'],
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  coverageThreshold: {
    './src/domain/': { lines: 90, branches: 85 },
    './src/data/': { lines: 85 },
    './src/stores/': { lines: 85 },
  },
};
