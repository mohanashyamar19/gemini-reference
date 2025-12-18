require('dotenv').config();
const { LLMFactory } = require('./services/llmFactory');

async function testLLM() {
    console.log('\n🔍 Testing LLM Connection...\n');
    console.log('Environment:');
    console.log(`  LLM_PROVIDER: ${process.env.LLM_PROVIDER}`);
    console.log(`  LLM_MODEL: ${process.env.LLM_MODEL}`);
    console.log(`  GEMINI_API_KEY: ${process.env.GEMINI_API_KEY ? '✅ Set' : '❌ Not set'}\n`);

    try {
        // Create model
        const model = LLMFactory.createModel(
            process.env.LLM_PROVIDER || 'gemini',
            process.env.LLM_MODEL
        );
        console.log('✅ Model created successfully\n');

        // Test invocation
        console.log('🧪 Testing model invocation with simple prompt...\n');
        const response = await model.invoke([
            { role: 'user', content: 'Say "Hello from Gemini!" in exactly that format.' }
        ]);

        console.log('✅ Model response received:\n');
        console.log(`Response: ${response.content || response.text}\n`);
        console.log('🎉 LLM connection test passed!\n');
        process.exit(0);
    } catch (error) {
        console.error('❌ LLM connection test failed:\n');
        console.error(`Error: ${error.message}\n`);
        console.error(`Stack: ${error.stack}\n`);
        process.exit(1);
    }
}

testLLM();
