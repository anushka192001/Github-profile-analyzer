const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// GitHub API configuration
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_HEADERS = {
    'User-Agent': 'GitHub-Repository-Analyzer',
    'Accept': 'application/vnd.github.v3+json'
};

// Add authentication if token is available
if (process.env.GITHUB_TOKEN) {
    GITHUB_HEADERS['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
    console.log('GitHub authentication enabled');
} else {
    console.log('⚠️ No GitHub token found - using unauthenticated requests (60/hour limit)');
}



// OpenRouter API configuration
const OPENROUTER_API_BASE = 'https://openrouter.ai/api/v1';
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || 'sk-or-v1-your-key-here';



// Helper function to handle GitHub API requests with rate limiting
async function makeGitHubRequest(url) {
    try {
        const response = await axios.get(url, { headers: GITHUB_HEADERS });
        
        // Log rate limit info
        const remaining = response.headers['x-ratelimit-remaining'];
        const reset = response.headers['x-ratelimit-reset'];
        console.log(`GitHub API: ${remaining} requests remaining`);
        
        return response;
    } catch (error) {
        if (error.response?.status === 403) {
            const resetTime = new Date(error.response.headers['x-ratelimit-reset'] * 1000);
            console.error(`Rate limit exceeded. Resets at: ${resetTime}`);
        }
        throw error;
    }
}


// Helper function to call OpenRouter AI
async function askAI(prompt) {
    try {
        console.log('Calling OpenRouter AI...');
        const response = await axios.post(`${OPENROUTER_API_BASE}/chat/completions`, {
            model: "meta-llama/llama-3.3-8b-instruct:free", // Free model
            messages: [
                {
                    role: "user",
                    content: prompt
                }
            ],
            max_tokens: 150,
            temperature: 0.7
        }, {
            headers: {
                'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'http://localhost:3000',
                'X-Title': 'GitHub Repository Analyzer'
            },
            timeout: 30000 // 30 second timeout
        });
        
        console.log('AI response received');
        return response.data.choices[0].message.content || 'AI analysis completed';
    } catch (error) {
        console.error('OpenRouter API error:', error.message);
        if (error.response) {
            console.error('API Response:', error.response.status, error.response.data);
        }
        return 'AI analysis temporarily unavailable - using basic description';
    }
}

// Get user repositories
app.get('/api/user/:username/repos', async (req, res) => {
    try {
        const { username } = req.params;
        const { ai = 'true' } = req.query;
        
        console.log(`Fetching repositories for user: ${username}`);
        const response = await makeGitHubRequest(`${GITHUB_API_BASE}/users/${username}/repos?per_page=50`);
        
        if (ai === 'true') {
            console.log(`Starting AI analysis for ${response.data.length} repositories...`);
            
            const reposWithAI = [];
            for (const repo of response.data.slice(0, 10)) { // Limit to 10 repos max
                console.log(`Analyzing repository: ${repo.name}`);
                
                // Try to fetch README content for better analysis
                let readmeContent = '';
                try {
                    console.log(`Fetching README for ${repo.name}...`);
                    const readmeResponse = await makeGitHubRequest(`${GITHUB_API_BASE}/repos/${repo.owner.login}/${repo.name}/contents/README.md`);
                    
                    if (readmeResponse.data.content) {
                        // Decode base64 content
                        const decodedContent = Buffer.from(readmeResponse.data.content, 'base64').toString('utf8');
                        readmeContent = decodedContent.substring(0, 800); // Get first 800 chars
                        console.log(`README found for ${repo.name} (${readmeContent.length} chars)`);
                    }
                } catch (readmeError) {
                    // Try alternative README filenames
                    try {
                        const readmeResponse2 = await makeGitHubRequest(`${GITHUB_API_BASE}/repos/${repo.owner.login}/${repo.name}/contents/readme.md`);
                        if (readmeResponse2.data.content) {
                            const decodedContent = Buffer.from(readmeResponse2.data.content, 'base64').toString('utf8');
                            readmeContent = decodedContent.substring(0, 800);
                            console.log(`README (lowercase) found for ${repo.name}`);
                        }
                    } catch (error2) {
                        console.log(`No README found for ${repo.name}`);
                    }
                }
                
                const aiDescription = await askAI(
                    `Analyze this GitHub repository and provide a brief 2-sentence description:
                    
                    Repository: ${repo.name}
                    Description: ${repo.description || 'No description provided'}
                    Language: ${repo.language || 'Unknown'}
                    Topics: ${repo.topics ? repo.topics.join(', ') : 'None'}
                    Stars: ${repo.stargazers_count}
                    ${readmeContent ? `README content: ${readmeContent}` : 'No README available'}
                    
                    Based on all available information, provide insights about what this repository contains and its purpose in exactly 2 sentences.`
                );
                
                reposWithAI.push({
                    ...repo,
                    ai_description: aiDescription
                });
            }
            
            console.log('AI analysis completed successfully');
            console.log(`🔍 DEBUG: Sending ${reposWithAI.length} repos with AI descriptions to frontend`);
            console.log(`🔍 DEBUG: First repo AI description sample: "${reposWithAI[0]?.ai_description?.substring(0, 100)}..."`);
            res.json(reposWithAI);
        } else {
            // Return repos without AI analysis (much faster)
            const reposWithBasicInfo = response.data.map(repo => ({
                ...repo,
                ai_description: `${repo.language || 'General'} repository: ${repo.description || 'No description available'}`
            }));
            
            res.json(reposWithBasicInfo);
        }
    } catch (error) {
        console.error('GitHub API error:', error.message);
        res.status(500).json({ error: 'Failed to fetch repositories' });
    }
});

// Get technology usage analytics for a user
app.get('/api/user/:username/tech-analytics', async (req, res) => {
    try {
        const { username } = req.params;
        
        console.log(`Fetching technology analytics for user: ${username}`);
       const response = await axios.get(`${GITHUB_API_BASE}/users/${username}/repos?per_page=100`, {
            headers: GITHUB_HEADERS
        });
        
        // Group repositories by year and language
        const techByYear = {};
        const yearTotals = {};
        
        response.data.forEach(repo => {
            const year = new Date(repo.created_at).getFullYear();
            const language = repo.language || 'Unknown';
            
            if (!techByYear[year]) {
                techByYear[year] = {};
                yearTotals[year] = 0;
            }
            
            techByYear[year][language] = (techByYear[year][language] || 0) + 1;
            yearTotals[year]++;
        });
        
        // Convert to percentage-based data for charts
        const chartData = [];
        const years = Object.keys(techByYear).sort();
        
        years.forEach(year => {
            const yearData = { year: parseInt(year) };
            const total = yearTotals[year];
            
            Object.keys(techByYear[year]).forEach(language => {
                const count = techByYear[year][language];
                const percentage = Math.round((count / total) * 100);
                yearData[language] = percentage;
            });
            
            chartData.push(yearData);
        });
        
        res.json(chartData);
        
    } catch (error) {
        console.error('Technology analytics error:', error.message);
        res.status(500).json({ error: 'Failed to fetch technology analytics' });
    }
});

// Get repository branches
app.get('/api/repo/:owner/:repo/branches', async (req, res) => {
    try {
        const { owner, repo } = req.params;
        const response = await axios.get(`${GITHUB_API_BASE}/repos/${owner}/${repo}/branches`, {
            headers: GITHUB_HEADERS
        });
        res.json(response.data);
    } catch (error) {
        console.error('GitHub API error:', error.message);
        res.status(500).json({ error: 'Failed to fetch branches' });
    }
});

// Get branch commits/history
app.get('/api/repo/:owner/:repo/commits/:branch', async (req, res) => {
    try {
        const { owner, repo, branch } = req.params;
       const response = await axios.get(`${GITHUB_API_BASE}/repos/${owner}/${repo}/commits?sha=${branch}&per_page=20`, {
            headers: GITHUB_HEADERS
        });
        res.json(response.data);
    } catch (error) {
        console.error('GitHub API error:', error.message);
        res.status(500).json({ error: 'Failed to fetch commit history' });
    }
});

// Get branch-specific description
app.get('/api/repo/:owner/:repo/branch/:branch/description', async (req, res) => {
    try {
        const { owner, repo, branch } = req.params;
        
        // Get branch info and recent commits
     const [branchInfo, commits] = await Promise.all([
    axios.get(`${GITHUB_API_BASE}/repos/${owner}/${repo}/branches/${branch}`, {
        headers: GITHUB_HEADERS
    }),
    axios.get(`${GITHUB_API_BASE}/repos/${owner}/${repo}/commits?sha=${branch}&per_page=10`, {
        headers: GITHUB_HEADERS
    })
]);
        
        // Get recent commit messages for context
        const recentCommits = commits.data.slice(0, 5).map(commit => commit.commit.message).join('; ');
        
        const aiDescription = await askAI(
            `Analyze this specific Git branch and describe what it contains:
            
            Repository: ${owner}/${repo}
            Branch: ${branch}
            Last commit: ${branchInfo.data.commit.commit.message}
            Recent commits: ${recentCommits}
            
            Provide a 2-sentence description of what this branch is for and what development work it contains.`
        );
        
        res.json({
            branch: branch,
            description: aiDescription,
            last_commit: branchInfo.data.commit.commit.message,
            last_commit_date: branchInfo.data.commit.commit.author.date
        });
    } catch (error) {
        console.error('Branch description error:', error.message);
        res.status(500).json({ error: 'Failed to get branch description' });
    }
});

// Compare two different repositories
app.get('/api/compare/repos/:owner1/:repo1/vs/:owner2/:repo2', async (req, res) => {
    try {
        const { owner1, repo1, owner2, repo2 } = req.params;
        
        // Get both repository details
        const [repo1Data, repo2Data] = await Promise.all([
            makeGitHubRequest(`${GITHUB_API_BASE}/repos/${owner1}/${repo1}`),
            makeGitHubRequest(`${GITHUB_API_BASE}/repos/${owner2}/${repo2}`)
        ]);
        
        const r1 = repo1Data.data;
        const r2 = repo2Data.data;
        
        const aiComparison = await askAI(
            `Compare these two GitHub repositories and highlight their differences:
            
            Repository 1: ${r1.full_name}
            - Description: ${r1.description || 'No description'}
            - Language: ${r1.language || 'Unknown'}
            - Stars: ${r1.stargazers_count}
            - Forks: ${r1.forks_count}
            - Size: ${r1.size}KB
            - Topics: ${r1.topics ? r1.topics.join(', ') : 'None'}
            - Created: ${r1.created_at}
            - Last updated: ${r1.updated_at}
            
            Repository 2: ${r2.full_name}
            - Description: ${r2.description || 'No description'}
            - Language: ${r2.language || 'Unknown'}
            - Stars: ${r2.stargazers_count}
            - Forks: ${r2.forks_count}
            - Size: ${r2.size}KB
            - Topics: ${r2.topics ? r2.topics.join(', ') : 'None'}
            - Created: ${r2.created_at}
            - Last updated: ${r2.updated_at}
            
            Provide a detailed comparison highlighting the key differences, similarities, and which repository might be better for different use cases.`
        );
        
        res.json({
            repository1: {
                name: r1.full_name,
                description: r1.description,
                language: r1.language,
                stars: r1.stargazers_count,
                forks: r1.forks_count,
                size: r1.size,
                topics: r1.topics
            },
            repository2: {
                name: r2.full_name,
                description: r2.description,
                language: r2.language,
                stars: r2.stargazers_count,
                forks: r2.forks_count,
                size: r2.size,
                topics: r2.topics
            },
            ai_comparison: aiComparison
        });
    } catch (error) {
        console.error('Repository comparison error:', error.message);
        res.status(500).json({ error: 'Failed to compare repositories' });
    }
});

// Compare two branches
app.get('/api/repo/:owner/:repo/compare/:baseBranch...:headBranch', async (req, res) => {
    try {
        const { owner, repo, baseBranch, headBranch } = req.params;
        const response = await axios.get(`${GITHUB_API_BASE}/repos/${owner}/${repo}/compare/${baseBranch}...${headBranch}`, {
    headers: GITHUB_HEADERS
});
        
        // Get AI analysis of the comparison
        const aiAnalysis = await askAI(
            `Analyze this Git branch comparison with commit history context:
            
            Repository: ${owner}/${repo}
            Comparing: ${baseBranch} (base) vs ${headBranch} (head)
            
            COMPARISON METRICS:
            - ${headBranch} is ${response.data.ahead_by} commits ahead of ${baseBranch}
            - ${headBranch} is ${response.data.behind_by} commits behind ${baseBranch}
            - Status: ${response.data.status}
            - Files changed: ${response.data.files ? response.data.files.length : 0}
            
            Based on these metrics and the typical development workflow, provide:
            1. Which branch appears to have the latest development work
            2. Whether these branches have diverged or one is simply ahead/behind
            3. Recommended action (merge, rebase, or sync needed)
            4. Brief assessment of the development activity level
            
            Keep the analysis practical and focused on development workflow implications.`
        );
        res.json({
            status: response.data.status,
            ahead_by: response.data.ahead_by,
            behind_by: response.data.behind_by,
            total_commits: response.data.total_commits,
            files: response.data.files,
            ai_analysis: aiAnalysis
        });
    } catch (error) {
        console.error('GitHub API error:', error.message);
        res.status(500).json({ error: 'Failed to compare branches' });
    }
});

// Health check for AI service
app.get('/api/health/ai', async (req, res) => {
    try {
        const testResponse = await askAI('Say "AI service is working" if you can read this.');
        if (testResponse.toLowerCase().includes('working') || testResponse.toLowerCase().includes('ai')) {
            res.json({ status: 'healthy', service: 'OpenRouter', response: testResponse });
        } else {
            res.json({ status: 'partial', service: 'OpenRouter', response: testResponse });
        }
    } catch (error) {
        res.status(503).json({ status: 'unhealthy', error: error.message });
    }
});

// Legacy endpoint for compatibility
app.get('/api/health/ollama', async (req, res) => {
    // Redirect to new AI health check
    try {
        const response = await axios.get(`http://localhost:${PORT}/api/health/ai`);
        res.json(response.data);
    } catch (error) {
        res.status(503).json({ status: 'unhealthy', error: 'AI service unavailable' });
    }
});

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Using OpenRouter AI service`);
    console.log(`🔍 DEBUG: API Key loaded: ${OPENROUTER_API_KEY ? 'YES (length: ' + OPENROUTER_API_KEY.length + ')' : 'NO'}`);
    console.log(`🔍 DEBUG: API Key starts with: ${OPENROUTER_API_KEY ? OPENROUTER_API_KEY.substring(0, 15) + '...' : 'undefined'}`);
    if (!process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY === 'sk-or-v1-your-key-here') {
        console.log('⚠️  Set OPENROUTER_API_KEY environment variable for AI features');
        console.log('⚠️  Without API key, AI features will show fallback messages');
    }
});