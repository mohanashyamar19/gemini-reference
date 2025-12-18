require('dotenv').config();
const { ChatGoogleGenerativeAI } = require("@langchain/google-genai");

async function testGeminiResponse() {
    console.log('\n🔍 Testing Gemini Response Structure...\n');

    try {
        const model = new ChatGoogleGenerativeAI({
            modelName: "gemini-2.5-flash",
            apiKey: process.env.GEMINI_API_KEY,
            temperature: 0.1,
        });

        console.log('📤 Sending test message to Gemini...\n');

        const response = await model.invoke([
            { role: 'user', content: 'Say exactly: Hello from Gemini!' }
        ]);

        console.log('📥 Response received!\n');
        console.log('Response object keys:', Object.keys(response));
        console.log('\nResponse structure:');
        console.log(JSON.stringify(response, null, 2));
        console.log('\n✅ Test complete!');

        console.log('\n📋 Field access tests:');
        console.log(`response.content: ${response.content}`);
        console.log(`response.text: ${response.text}`);
        console.log(`response.lc_kwargs?.content: ${response.lc_kwargs?.content}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        console.error('Stack:', error.stack);
        process.exit(1);
    }
}

testGeminiResponse();
