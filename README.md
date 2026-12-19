# AI WorkSphere 

### Employee Task & Knowledge Management System

WorkSphere AI is a role-based employee task and knowledge management platform designed to simplify organizational workflows. It combines task management, employee collaboration, document management and an AI-powered Retrieval-Augmented Generation (RAG) chatbot in one application.

The platform provides separate workspaces for HR Administrators, Managers and Employees, with role-based access to organizational information and features.

## Features and Functionality

### 1. Role-Based Authentication and Authorization
- Separate access for HR Administrators, Managers and Employees.
- JWT-based authentication.
- Password hashing using bcrypt.
- Protected routes and role-based permissions.
- Forgot password and password reset functionality.
- HR account provisioning through a controlled bootstrap process.
- Employee registration with controlled department assignment.
- Token invalidation on logout and password changes/resets.

### 2. Employee and Department Management
- Manage employee information.
- Organize employees into departments.
- Manage manager and employee relationships.
- Restrict management operations according to user roles.

### 3. Task Management
- Create and assign tasks to employees.
- Set task priorities and deadlines.
- Track task progress and status.
- Support task submissions and review workflows.
- Allow managers to approve submissions or request revisions.
- Enforce team-level access restrictions for managers.

### 4. AI-Powered RAG Chatbot
- AI-powered question answering using organizational documents.
- Supports document-based knowledge retrieval.
- Document text extraction and chunking.
- Embedding generation and semantic retrieval.
- Context-aware responses using an LLM.
- Source-aware responses to help users verify information.
- Access-controlled retrieval to protect restricted organizational information.

**Knowledge access scopes:**
- Organization: Organization-level information permitted for the user.
- Department: Department-specific information.
- Personal: Information accessible to the individual user.

### 5. Document Management
- Upload supported organizational documents.
- Extract and process document content.
- Generate embeddings for semantic retrieval.
- Associate documents with appropriate access permissions.
- Restrict retrieval based on document access rules.

### 6. Leave Management
- Submit employee leave requests.
- Review leave requests according to assigned permissions.
- Approve or reject requests.

### 7. Real-Time Notifications
- Real-time updates using Socket.IO.
- Task-related notifications.
- Submission and review notifications.
- Leave-related notifications.
- Notification history and unread count management.

### 8. Role-Based Dashboards
- HR dashboard for organizational management.
- Manager dashboard for team and task monitoring.
- Employee dashboard for personal tasks and activities.

## Technologies Used

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS |
| Routing | React Router DOM |
| State Management | Context API |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Real-Time Communication | Socket.IO |
| AI Service | Python, FastAPI |
| RAG Framework | LangChain |
| LLM | Gemini / OpenAI |
| Vector Search | MongoDB Atlas Vector Search |
| Document Processing | PyMuPDF, python-docx |
| API Testing | Postman |
| Version Control | Git, GitHub |

## Application Architecture

WorkSphere AI follows a modular architecture with three primary application layers.

1. **Frontend:** React application responsible for the user interface and role-specific dashboards.
2. **Backend:** Node.js and Express application responsible for authentication, authorization, business logic, database operations and real-time communication.
3. **AI/RAG Service:** Independent Python FastAPI service responsible for document processing, embeddings, retrieval and AI-generated responses.

### Architecture Overview

```mermaid
flowchart TD
    A[HR Administrator]
    B[Manager]
    C[Employee]

    A --> D[React Frontend]
    B --> D
    C --> D

    D <--> E[Node.js / Express Backend]

    E <--> F[(MongoDB Atlas)]
    E <--> G[Python FastAPI AI Service]

    G --> H[Document Extraction]
    H --> I[Text Chunking]
    I --> J[Embeddings]
    J --> K[Vector Search]
    K --> L[LLM - Gemini / OpenAI]
    L --> G

    G --> E
    E --> D
```

### RAG Workflow

1. An authorized user uploads a document.
2. The AI service extracts its text.
3. The text is divided into smaller chunks.
4. Embeddings are generated for the chunks.
5. The embeddings are stored for semantic retrieval.
6. A user submits a question to the chatbot.
7. The system checks document permissions and retrieves relevant context.
8. The LLM generates a response using the retrieved information.
9. The response and available source references are returned to the frontend.

## Project Structure

```text
worksphere-ai/
│
├── frontend/
│   └── src/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── sockets/
│   └── server.js
│
├── ai-service/
│   ├── app/
│   ├── main.py
│   └── requirements.txt
│
├── uploads/
├── .gitignore
└── README.md
```

*The structure above is an architectural overview. Refer to the actual source folders for the complete implementation.*

## Setup and Installation

### Prerequisites

Install the following before running the project:

- Node.js and npm
- Python
- MongoDB or MongoDB Atlas account
- Git
- GitHub account
- Required LLM API credentials (Gemini or OpenAI, depending on configuration)

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/worksphere-ai.git
cd worksphere-ai
```

### 2. Backend Setup

```powershell
cd backend
npm install
```

Configure the backend environment variables using the provided `.env.example` file.

```powershell
Copy-Item .env.example .env
```

Add the required MongoDB connection string, JWT secrets and other configuration values.

### 3. AI / RAG Service Setup

Open a separate terminal:

```powershell
cd ai-service

python -m venv .venv

.\.venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

Configure the required AI provider credentials and vector database settings according to the project's environment configuration.

### 4. Frontend Setup

Open another terminal:

```powershell
cd frontend
npm install
```

Configure the frontend environment variables using the project's `.env.example` file, if provided.

## Running the Application

Run all three services in separate VS Code terminals.

### 1. Backend

**URL:** http://localhost:5000

```powershell
cd C:\Users\omkar\OneDrive\Desktop\Ai_WorkSpace\worksphere-ai\backend

npm run dev
```

### 2. AI / RAG Service

**URL:** http://127.0.0.1:8000

```powershell
cd C:\Users\omkar\OneDrive\Desktop\Ai_WorkSpace\worksphere-ai\ai-service

.\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend

**URL:** http://localhost:5173

```powershell
cd C:\Users\omkar\OneDrive\Desktop\Ai_WorkSpace\worksphere-ai\frontend

npm run dev
```

Once all three services are running, open:

**http://localhost:5173**

Log in using the appropriately provisioned development accounts.

## Seed Accounts and Testing

WorkSphere AI supports three user roles: HR Administrator, Manager, and Employee.

For local development, seed accounts can be created for testing role-based access and dashboard functionality.

| Role | Email |
|---|---|
| HR Administrator | hr@worksphere.ai |
| Manager | manager@worksphere.ai |
| Employee | employee@worksphere.ai |

### Configure Seed Credentials

Seed credentials can be customized using environment variables in `backend/.env`.

```env
SEED_HR_EMAIL=hr@worksphere.ai
SEED_HR_PASSWORD=your_secure_password

SEED_MANAGER_EMAIL=manager@worksphere.ai
SEED_MANAGER_PASSWORD=your_secure_password

SEED_EMPLOYEE_EMAIL=employee@worksphere.ai
SEED_EMPLOYEE_PASSWORD=your_secure_password
```

### Run the Seed Script

From the backend directory, execute:

```powershell
npm run seed
```

This creates or updates the three designated seed accounts in MongoDB.

**Note:** Running the seed command resets passwords for the configured seed email addresses. Other user accounts remain untouched.

These accounts are intended for local development and testing. Do not use default seed credentials in production.



## Testing

Testing was performed during development to check application functionality and address identified issues.

### Development Testing

- Reviewed frontend, backend and Python RAG service.
- Checked authentication and authorization logic.
- Reviewed task assignment and submission workflows.
- Checked notification count handling.
- Added login and notification regression tests.

### Current Test Status

- Backend test suite: **9 tests passing** using `npm test`.
- Login tests use mocked user lookup and password comparison.
- Live database and API integration testing was not covered by those login tests.

Additional integration, end-to-end and RAG permission testing should be performed against the configured application environment before production deployment.

## AI-Assisted Development Experience – CodeZero

CodeZero was used during the development process as an AI-assisted coding and repository analysis tool.

It helped analyze the existing codebase, identify potential issues, review application logic and support targeted implementation improvements.

### Specific Tasks Performed Using CodeZero

**1. Project Architecture and Codebase Audit**

Used CodeZero to analyze the React frontend, Express backend and Python RAG service, identify architectural concerns and review the existing implementation.

**2. Authentication and Authorization Improvements**

Used CodeZero to review authentication and access-control logic, improve employee registration restrictions, introduce controlled HR account provisioning and strengthen token invalidation on logout and password changes.

**3. Task Management and Workflow Validation**

Used CodeZero to identify and address issues involving manager team-level task reassignment permissions and task/submission status transitions.

**4. Notification Handling and Regression Testing**

Used CodeZero to investigate notification count inconsistencies involving duplicate events and repeated read operations, and add regression tests for the affected functionality.

**5. Security and Code Quality Review**

Used CodeZero to identify potential risks involving secret configuration, input validation, access control and application behaviour, and improve the relevant implementation.

### Development Outcome

- Improved authentication and authorization controls.
- Strengthened task and submission workflow restrictions.
- Improved notification count consistency.
- Added login and notification regression tests.
- Achieved 9 passing tests with the existing backend test suite.
- No additional dependencies were installed during the described improvement work.

CodeZero assisted with analysis, planning and code improvements. Implementation decisions and testing results were reviewed against the project requirements.

 
 
## Screenshots 

 

### 1. HR Dashboard
![HR Dashboard](docs/DashBoard.png)

### 3. Manager Dashboard
![Manager Dashboard](docs/screenshots/manager-dashboard.png)

### 4. Employee Dashboard
![Employee Dashboard](docs/screenshots/employee-dashboard.png)

### 5. Department Management
![Task Management](docs/Department.png)

### 6. AI Chatbot
![AI Chatbot](docs/Ai_Assistant.png)

### 7. Document Management
![Document Management](docs/Documents.png)


 
## Future Improvements

- Expand automated integration and end-to-end test coverage.
- Improve RAG evaluation and retrieval quality.
- Add more detailed organizational analytics.
- Introduce scalable document-processing workflows.
- Improve monitoring, logging and deployment automation.

## Author

**Omkar Wable**

- GitHub: https://github.com/omkar-077
- LinkedIn: https://linkedin.com/in/omkar-wable-22712a320/

---

*WorkSphere AI – Bringing employee collaboration, task management and organizational knowledge together in one platform.*
