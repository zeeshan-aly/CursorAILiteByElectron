#!/usr/bin/env python3
"""
Comprehensive test script for AI Code Assistant Extension v2.0
Tests all features: code editing, chat, completions, and context awareness
"""

import requests
import json
import time

def test_backend_health():
    """Test if the backend is running and healthy"""
    try:
        response = requests.get("http://localhost:8000/health", timeout=5)
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Backend is healthy: {data['status']}")
            return True
        else:
            print(f"❌ Backend returned status: {response.status_code}")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Cannot connect to backend: {e}")
        return False

def test_code_editing():
    """Test the code editing endpoint"""
    print("\n🧪 Testing Code Editing...")
    
    test_code = """
function calculateTotal(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += items[i].price;
  }
  return total;
}
"""
    
    request_data = {
        "prompt": "Refactor this code to use modern JavaScript features",
        "code": test_code
    }
    
    try:
        response = requests.post(
            "http://localhost:8000/ai",
            json=request_data,
            timeout=30
        )
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Code editing successful!")
            print(f"Original code length: {len(test_code)} characters")
            print(f"Refactored code length: {len(data['completion'])} characters")
            print(f"Refactored code preview: {data['completion'][:100]}...")
            return True
        else:
            print(f"❌ Code editing failed: {response.status_code}")
            print(f"Error: {response.text}")
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Code editing request failed: {e}")
        return False

def test_chat():
    """Test the chat endpoint"""
    print("\n🧪 Testing Chat...")
    
    messages = [
        {
            "role": "user",
            "content": "Hello! Can you help me understand what this function does?",
            "timestamp": "2024-01-01T00:00:00Z"
        }
    ]
    
    context = {
        "currentFile": {
            "path": "/test/example.js",
            "language": "javascript",
            "content": "function add(a, b) { return a + b; }"
        },
        "selectedText": "function add(a, b) { return a + b; }",
        "errors": [
            {"message": "Unused variable 'x'", "severity": 1}
        ]
    }
    
    request_data = {
        "messages": messages,
        "context": context
    }
    
    try:
        response = requests.post(
            "http://localhost:8000/chat",
            json=request_data,
            timeout=30
        )
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Chat successful!")
            print(f"AI Response: {data['message'][:100]}...")
            if data.get('suggestions'):
                print(f"Suggestions: {data['suggestions']}")
            return True
        else:
            print(f"❌ Chat failed: {response.status_code}")
            print(f"Error: {response.text}")
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Chat request failed: {e}")
        return False

def test_completions():
    """Test the completions endpoint"""
    print("\n🧪 Testing Inline Completions...")
    
    test_code = """function processData(data) {
  const result = [];
  for (let item of data) {
    if (item.isValid) {
      result.push(item.value);
    }
  }
  return result;
}

function calculateAverage(numbers) {
  let sum = 0;
  for (let num of numbers) {
    sum += num;
  }
  return sum / numbers.length;
}

function main() {
  const data = [1, 2, 3, 4, 5];
  const average = calculateAverage(data);
  console.log("Average:", average);
  
  // Complete this line:
  const processed = processData(data);
|CURSOR|
"""
    
    request_data = {
        "prompt": "Complete the following code",
        "code": test_code,
        "position": {
            "line": 20,
            "character": 0
        },
        "context": {
            "currentFile": {
                "path": "/test/example.js",
                "language": "javascript"
            }
        }
    }
    
    try:
        response = requests.post(
            "http://localhost:8000/completions",
            json=request_data,
            timeout=30
        )
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Completions successful!")
            print(f"Number of completions: {len(data['completions'])}")
            for i, completion in enumerate(data['completions']):
                print(f"  {i+1}. {completion}")
            return True
        else:
            print(f"❌ Completions failed: {response.status_code}")
            print(f"Error: {response.text}")
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Completions request failed: {e}")
        return False

def test_context_awareness():
    """Test context awareness features"""
    print("\n🧪 Testing Context Awareness...")
    
    # Test with git diff context
    messages = [
        {
            "role": "user",
            "content": "What do you think about these changes?",
            "timestamp": "2024-01-01T00:00:00Z"
        }
    ]
    
    context = {
        "currentFile": {
            "path": "/src/utils.js",
            "language": "javascript",
            "content": "export function formatDate(date) { return date.toISOString(); }"
        },
        "gitDiff": """
diff --git a/src/utils.js b/src/utils.js
index 1234567..abcdefg 100644
--- a/src/utils.js
+++ b/src/utils.js
@@ -1,3 +1,5 @@
 export function formatDate(date) {
-  return date.toISOString();
+  if (!date) return null;
+  return date.toISOString();
 }
""",
        "errors": [
            {"message": "Parameter 'date' may be null", "severity": 2}
        ]
    }
    
    request_data = {
        "messages": messages,
        "context": context
    }
    
    try:
        response = requests.post(
            "http://localhost:8000/chat",
            json=request_data,
            timeout=30
        )
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Context awareness successful!")
            print(f"AI Response: {data['message'][:150]}...")
            return True
        else:
            print(f"❌ Context awareness failed: {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Context awareness request failed: {e}")
        return False

def main():
    """Run all tests"""
    print("🚀 AI Code Assistant Extension v2.0 - Comprehensive Test Suite")
    print("=" * 60)
    
    # Test backend health first
    if not test_backend_health():
        print("\n❌ Backend is not running. Please start it with: python ai_backend.py")
        return
    
    # Run all feature tests
    tests = [
        ("Code Editing", test_code_editing),
        ("Chat", test_chat),
        ("Inline Completions", test_completions),
        ("Context Awareness", test_context_awareness)
    ]
    
    results = []
    for test_name, test_func in tests:
        try:
            result = test_func()
            results.append((test_name, result))
        except Exception as e:
            print(f"❌ {test_name} test crashed: {e}")
            results.append((test_name, False))
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 Test Results Summary:")
    print("=" * 60)
    
    passed = 0
    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name:20} {status}")
        if result:
            passed += 1
    
    print(f"\nTotal: {passed}/{len(results)} tests passed")
    
    if passed == len(results):
        print("\n🎉 All tests passed! Your AI Code Assistant is ready to use.")
        print("\nNext steps:")
        print("1. Build the VS Code extension: npm run compile")
        print("2. Press F5 in VS Code to test the extension")
        print("3. Try the AI Chat panel and inline completions!")
    else:
        print(f"\n⚠️  {len(results) - passed} test(s) failed. Check the backend logs for details.")

if __name__ == "__main__":
    main()

