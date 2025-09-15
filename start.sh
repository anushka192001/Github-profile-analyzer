#!/bin/bash

# Start Ollama service in background
echo "Starting Ollama service..."
ollama serve &

# Wait for Ollama to start
sleep 10

# Pull Gemma2 model (using 2b as 1b might not be available)
echo "Pulling Gemma2 model..."
ollama pull gemma2:2b

# Start the Node.js application
echo "Starting web application..."
npm start