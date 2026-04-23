/**
 * Simple test suite for GitSkill Analyzer modules
 */
async function runTests() {
  console.log('🧪 Running GitSkill Analyzer Module Tests...\n');
  
  let testsPassed = 0;
  let testsTotal = 0;

  async function test(name, testFn) {
    testsTotal++;
    try {
      await testFn();
      console.log(`✅ ${name}`);
      testsPassed++;
    } catch (error) {
      console.log(`❌ ${name}: ${error.message}`);
    }
  }

  // Test 1: Check if modules can be imported
  test('Module Imports', async () => {
    const GitHubClient = (await import('../src/github-client.js')).default;
    const SkillAnalyzer = (await import('../src/skill-analyzer.js')).default;
    const AIIntegration = (await import('../src/ai-integration.js')).default;
    const Cache = (await import('../src/cache.js')).default;
    
    if (!GitHubClient) throw new Error('GitHub client not imported');
    if (!SkillAnalyzer) throw new Error('Skill analyzer not imported');
    if (!AIIntegration) throw new Error('AI integration not imported');
    if (!Cache) throw new Error('Cache not imported');
  });

  // Test 2: Check AI status
  test('AI Status Check', async () => {
    const { default: AIIntegration } = await import('../src/ai-integration.js');
    const aiIntegration = new AIIntegration();
    const status = aiIntegration.getStatus();
    
    if (typeof status.openai !== 'boolean') throw new Error('OpenAI status invalid');
    if (typeof status.anthropic !== 'boolean') throw new Error('Anthropic status invalid');
    if (typeof status.available !== 'boolean') throw new Error('Available status invalid');
  });

  // Test 3: Cache functionality
  test('Cache Functionality', async () => {
    const { default: Cache } = await import('../src/cache.js');
    const cache = new Cache();
    
    const testKey = 'test:key';
    const testValue = { test: 'data' };
    
    cache.set(testKey, testValue);
    const retrieved = cache.get(testKey);
    
    if (!retrieved) throw new Error('Cache set/get failed');
    if (retrieved.test !== testValue.test) throw new Error('Cache data mismatch');
    
    cache.del(testKey);
    const afterDelete = cache.get(testKey);
    if (afterDelete) throw new Error('Cache deletion failed');
  });

  // Test 4: Skill extraction normalization
  test('Skill Normalization', async () => {
    const { normalizeTechnology, applyInferenceRules } = await import('../src/skill-extractor.js');
    
    // Test normalization
    if (normalizeTechnology('js') !== 'JavaScript') throw new Error('JS normalization failed');
    if (normalizeTechnology('react.js') !== 'React') throw new Error('React normalization failed');
    if (normalizeTechnology('ts') !== 'TypeScript') throw new Error('TS normalization failed');
    
    // Test inference
    const skills = ['Express.js'];
    const inferred = applyInferenceRules(skills);
    if (!inferred.includes('Node.js')) throw new Error('Inference rules failed');
  });

  // Test 5: Skill analyzer functionality
  test('Skill Analyzer Basic', async () => {
    const { default: SkillAnalyzer } = await import('../src/skill-analyzer.js');
    const skillAnalyzer = new SkillAnalyzer();
    
    const testRepo = {
      id: 123,
      name: 'test-repo',
      description: 'A React and Node.js application',
      topics: ['javascript', 'react']
    };
    
    const testData = {
      languages: { JavaScript: 1000, TypeScript: 500 },
      dependencyFiles: {},
      readme: 'This project uses React and Express.js'
    };
    
    skillAnalyzer.reset();
    const skills = skillAnalyzer.analyzeRepository(testRepo, testData);
    
    if (!Array.isArray(skills)) throw new Error('Skills should be an array');
    if (skills.length === 0) throw new Error('No skills extracted');
    
    const results = skillAnalyzer.getAnalysisResults();
    if (results.total_repositories !== 1) throw new Error('Repository count mismatch');
  });

  console.log(`\n📊 Test Results: ${testsPassed}/${testsTotal} tests passed`);
  
  if (testsPassed === testsTotal) {
    console.log('🎉 All tests passed!');
    return true;
  } else {
    console.log('⚠️  Some tests failed');
    return false;
  }
}

// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runTests()
    .then(success => process.exit(success ? 0 : 1))
    .catch(error => {
      console.error('Test execution failed:', error);
      process.exit(1);
    });
}

export default runTests;
