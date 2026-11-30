/** @type {import('jest').Config} */
const nextJest = require('next/jest');

const createJestConfig = nextJest({
  dir: '.',
});

const customJestConfig = {
  // 테스트 프레임워크 설치 후 실행
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', {
      tsconfig: 'tsconfig.json',
    }],
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  testMatch: [
    '**/__tests__/**/*.[jt]s?(x)',
    '**/?(*.)+(spec|test).[jt]s?(x)',
  ],
  // E2E 테스트(Playwright)는 Jest가 아니라 Playwright가 실행하므로 제외
  testPathIgnorePatterns: ['/e2e/', '/_legacy/', '/node_modules/'],
};

module.exports = createJestConfig(customJestConfig);
