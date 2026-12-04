# DevOps Pipeline Optimization System - Frontend

This repository contains the complete interactive frontend for the DevOps Pipeline Optimization System. It is built using **React**, **Vite**, **Tailwind CSS**, and **Recharts**. 

Currently, this application runs entirely in frontend-only mode using mock data, allowing you to seamlessly integrate it with a Python Flask REST API in the future.

## 🚀 Features Implemented

*   **Overview Dashboard**: Visualization of overall pipeline health, duration trends, run outcomes, and top optimization recommendations.
*   **Pipeline Runs Explorer**: Searchable and filterable history of CI/CD executions with detailed stage-by-stage analysis and simulated build logs.
*   **Stage Analytics**: Deep-dive into specific stages to identify execution bottlenecks.
*   **Optimization Center**: AI-style recommendations for improving execution time, complete with review workflows.
*   **Mutation Testing**: Detailed breakdown of mutation testing scores to identify gaps in test suite quality.
*   **Performance Comparison Calculator**: Tool to calculate the ROI of optimizations by comparing baseline vs. optimized execution times.
*   **Settings Panel**: Configurable frontend preferences and backend connection tests.

## 🛠️ Setup Instructions

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) (v16 or higher) installed.

### 1. Open in VS Code
Open this project folder in Visual Studio Code.

### 2. Install Dependencies
Run the following command in the VS Code terminal to install all required packages:
\`\`\`bash
npm install
\`\`\`

### 3. Run the Development Server
Start the Vite development server:
\`\`\`bash
npm run dev
\`\`\`
The application will be accessible at `http://localhost:5173`.

### 4. Build for Production
To build the optimized static files for production deployment:
\`\`\`bash
npm run build
\`\`\`
The bundled files will be generated in the `dist` folder.

## 🔌 Future Backend Integration

The data service layer is located at `src/services/pipelineService.js`. When your Python Flask backend is ready, replace the mock `setTimeout` functions in that file with actual HTTP requests (`fetch` or `axios`).

**Expected API Endpoints:**
*   `GET /api/runs` - List pipeline run history
*   `GET /api/runs/:id` - Get details and logs for a specific run
*   `GET /api/metrics/stages` - Analytics for each pipeline stage
*   `GET /api/metrics/trends` - Historical duration trend data
*   `GET /api/recommendations` - Active pipeline optimization suggestions
*   `GET /api/mutations` - Recent mutation testing outcomes

## 🚀 Pushing to GitHub

To push this codebase to your own GitHub repository:
1. Create a new empty repository on GitHub.
2. Run the following commands in the terminal:
\`\`\`bash
git init
git add .
git commit -m "Initial commit: DevOps Dashboard Frontend"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git push -u origin main
\`\`\`
