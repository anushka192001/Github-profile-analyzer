# 🚀 GitHub Repository Analyzer

A comprehensive Docker-based application that analyzes GitHub repositories using Ollama AI with the Gemma2 model. This single-page application provides AI-powered insights into repositories, branches, and comparisons.

![GitHub Analyzer](https://img.shields.io/badge/AI_Powered-Gemma2-blue?style=for-the-badge)
![Docker](https://img.shields.io/badge/Docker-Ready-blue?style=for-the-badge&logo=docker)
![Node.js](https://img.shields.io/badge/Node.js-Express-green?style=for-the-badge&logo=node.js)
![MongoDB](https://img.shields.io/badge/MongoDB-Used-green?style=for-the-badge&logo=mongodb)

## ✨ Features

- 🔍 **Repository Discovery**: Search any GitHub user's repositories
- 🤖 **AI Analysis**: Get intelligent descriptions of repositories using Gemma2
- 🌳 **Branch Exploration**: View all branches with detailed commit history
- 🔄 **Branch Comparison**: Compare any two branches with AI-powered analysis
- 📊 **Visual Interface**: Modern, responsive single-page design
- 🐳 **Fully Dockerized**: Easy setup and deployment
- ⚡ **Real-time Status**: Live AI service monitoring
- 📱 **Mobile Responsive**: Works on all devices
- -  **Fast and efficient responses**: The system ensures fast and efficient lookups by caching previously requested user profiles by someone else using mongodb.

## 📁 Project Structure

```
github-analyzer/
├── 📄 Dockerfile              # Docker container configuration
├── 📄 docker-compose.yml      # Multi-service orchestration
├── 📄 package.json           # Node.js dependencies
├── 📄 server.js              # Backend API server
├── 📄 start.sh               # Container startup script
├── 📄 README.md              # This file
└── 📁 public/
    └── 📄 index.html         # Frontend application
```

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose installed
- At least 4GB RAM available
- Internet connection (for GitHub API and AI model)

### Installation

1. **Clone or create the project directory:**
   ```bash
   mkdir github-analyzer
   cd github-analyzer
   ```

2. **Create all necessary files** (copy content from the provided artifacts):
   - `Dockerfile`
   - `docker-compose.yml`
   - `package.json`
   - `server.js`
   - `start.sh`
   - `public/index.html`

3. **Make startup script executable:**
   ```bash
   chmod +x start.sh
   ```

4. **Build and run with Docker Compose:**
   ```bash
   docker-compose up --build
   ```

5. **Wait for complete setup** (first run takes longer):
   ```
   ✅ Starting Ollama service...
   ✅ Pulling Gemma2 model... (may take 1-2 minutes)
   ✅ Starting web application...
   ✅ Server running on port 3000
   ```

6. **Access the application:**
   ```
   🌐 http://localhost:3000
   ```

## 🎯 Usage Guide

### Basic Workflow

1. **🔍 Search Repositories**
   - Enter any GitHub username (e.g., "octocat", "anushka192001")
   - Click "Analyze Repositories"
   - Wait for AI to analyze each repository

2. **📊 Explore Repository Details**
   - View AI-generated descriptions for each repo
   - See repository statistics (stars, forks, size, last update)
   - Click any repository card to expand

3. **🌳 Browse Branches**
   - See all available branches in the repository
   - Click branch names to view commit history
   - Select multiple branches for comparison

4. **🔄 Compare Branches**
   - Choose any two branches from the dropdown
   - Click "Compare Branches"
   - Get AI-powered analysis of differences

### Example Usernames to Try
- `octocat` - GitHub's mascot account
- `torvalds` - Linux creator
- `gaearon` - React core team
- `sindresorhus` - Popular open source contributor

## 🛠️ API Endpoints

| Endpoint | Method | Description |
|----------
