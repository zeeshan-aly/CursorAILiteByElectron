#!/bin/bash

# Test script for AI Code Assistant Extension
# This script helps set up and test the AI backend

echo "AI Code Assistant Extension Test Setup"
echo "======================================"

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed. Please install Python 3 first."
    exit 1
fi

echo "✅ Python 3 is installed"

# Check if pip is installed
if ! command -v pip3 &> /dev/null; then
    echo "❌ pip3 is not installed. Please install pip3 first."
    exit 1
fi

echo "✅ pip3 is installed"

# Install Python dependencies
echo "📦 Installing Python dependencies..."
pip3 install -r requirements.txt

if [ $? -eq 0 ]; then
    echo "✅ Python dependencies installed successfully"
else
    echo "❌ Failed to install Python dependencies"
    exit 1
fi

# Check if Ollama is installed
if ! command -v ollama &> /dev/null; then
    echo "⚠️  Ollama is not installed. Please install Ollama from https://ollama.ai/"
    echo "   After installing Ollama, run: ollama pull codellama"
    echo "   Then restart this script."
    exit 1
fi

echo "✅ Ollama is installed"

# Check if codellama model is available
if ! ollama list | grep -q "codellama"; then
    echo "📥 Pulling codellama model (this may take a while)..."
    ollama pull codellama
    
    if [ $? -eq 0 ]; then
        echo "✅ codellama model installed successfully"
    else
        echo "❌ Failed to install codellama model"
        exit 1
    fi
else
    echo "✅ codellama model is available"
fi

# Start the backend server
echo "🚀 Starting AI backend server..."
echo "   The server will run on http://localhost:8000"
echo "   Press Ctrl+C to stop the server"
echo ""

python3 ai_backend.py

