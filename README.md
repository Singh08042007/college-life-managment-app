<div align="center">
  <img src="public/campus-nexus-logo.png" alt="Campus Nexus Logo" width="140" height="140" style="border-radius: 24px; box-shadow: 0 10px 25px rgba(79, 70, 229, 0.3);" />
  
  # 🎓 Campus Nexus
  ### *The Ultimate All-in-One Student Operating System*

  [![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
  [![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
  [![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
  [![PWA Ready](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

  ---

  [🌐 Live Demo](https://collegemanagment.lovable.app/) • [✨ Features](#-key-features) • [🚀 Quick Start](#-getting-started) • [🛠️ Tech Stack](#%EF%B8%8F-tech-stack)

</div>

<br />

## 📌 Executive Summary

**Campus Nexus** is a modern, enterprise-grade web application designed to empower college students to master their academic journey, boost productivity, manage personal finances, and connect with their campus community—all from a unified, intuitive dashboard.

Built with performance, responsiveness, and aesthetics in mind, **Campus Nexus** features dynamic glassmorphism dark/light UI, offline PWA support, interactive data visualizers, keyboard command navigation, and real-time backend synchronization.

---

## ✨ Key Features

### 📊 1. Overview Dashboard & Analytics
- **Live Clock & Date Header**: Displays current date, day, and real-time clock.
- **Academic Metrics Grid**: At-a-glance cards for total tasks, completed assignments, upcoming deadlines, total courses, and budget health.
- **Daily Progress Bar**: Interactive daily goal completion visualizer.

### 📅 2. Yearly Study Heatmap & Tracker
- **GitHub-style Heatmap Graph**: Visualize daily study activity and consistency across 365 days.
- **Session Logger**: Record daily study duration, notes, and topic achievements.

### 🎯 3. CGPA Calculator & Goal Simulator
- **Predicted CGPA Simulator**: Calculate current GPA/CGPA based on credit weightings and course grades.
- **Graduation Score Targeter**: Simulate required future semester grades to achieve target CGPA goals.

### 📚 4. Course Manager
- **Course Repository**: Store course titles, codes, credit units, instructor contacts, and classroom locations.
- **Syllabus & Grade Tracker**: Keep syllabus details organized by semester.

### ⏱️ 5. Focus Pomodoro Timer
- **Custom Focus Sessions**: Scientifically backed 25/5 focus and break intervals.
- **Productivity Streaks**: Track completed focus sessions with audio notifications and visual timers.

### ✅ 6. Interactive Task Board
- **Kanban & List Views**: Organize tasks by status (*To Do*, *In Progress*, *Completed*).
- **Prioritization & Deadlines**: Tag tasks with high/medium/low priority, categories, and due dates.

### 💰 7. Budget & Expense Manager
- **Financial Health Monitor**: Set monthly budgets and track daily student expenses.
- **Spending Analytics**: Categorized charts for food, books, transport, and leisure expenses.

### 💬 8. Campus Chat & Community
- **Student Discussion Board**: Share notes, ask questions, and post campus updates in real-time.

### ⚡ 9. Command Palette (`Cmd + K` / `Ctrl + K`)
- **Global Keyboard Navigation**: Instant search across navigation tabs, quick actions, and setting preferences.

### 📱 10. Mobile Responsive & PWA Ready
- **Mobile Drawer Menu**: Smooth slide-in mobile navigation drawer with backdrop click-outside dismissal and mobile close triggers.
- **Installable PWA**: Install directly on iOS, Android, macOS, or Windows for fast offline capability.

---

## 🛠️ Tech Stack

| Domain | Technologies |
| :--- | :--- |
| **Frontend Framework** | [React 18](https://react.dev/) + [Vite](https://vitejs.dev/) |
| **Language** | [TypeScript](https://www.typescriptlang.org/) |
| **Styling & Design System** | [Tailwind CSS](https://tailwindcss.com/) + Glassmorphism + Radix UI primitives |
| **Icons** | [Lucide React](https://lucide.dev/) |
| **Database & Auth** | [Supabase](https://supabase.com/) (PostgreSQL + Auth + Realtime) |
| **Notifications** | [Sonner](https://sonner.emilkowal.ski/) |
| **PWA & Offline** | Service Worker + Web App Manifest |

---

## 🚀 Getting Started

### Prerequisites
Make sure you have the following installed locally:
- [Node.js](https://nodejs.org/) (v18.0.0 or higher)
- [npm](https://www.npmjs.com/) or [bun](https://bun.sh/)

### Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Singh08042007/college-life-managment-app.git
   cd college-life-managment-app
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root directory and add your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-supabase-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

4. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:8080` in your browser.

5. **Build for Production**:
   ```bash
   npm run build
   ```

---

## 📂 Project Structure

```text
college-life-managment-app/
├── public/
│   ├── campus-nexus-logo.png    # Primary high-res app logo
│   ├── manifest.json            # PWA manifest
│   └── sw.js                    # Offline Service Worker
├── src/
│   ├── components/
│   │   ├── dashboard/
│   │   │   ├── DashboardHeader.tsx   # Top navigation header & live clock
│   │   │   ├── NavigationTabs.tsx    # Mobile/Desktop tab bar
│   │   │   ├── OverviewTab.tsx       # Analytics dashboard
│   │   │   ├── Sidebar.tsx           # Collapsible & mobile navigation sidebar
│   │   │   ├── StatsGrid.tsx         # Dashboard metrics summary
│   │   │   └── WelcomeHeader.tsx     # Personalized welcome card
│   │   ├── ui/                       # Reusable UI component library
│   │   ├── AuthPage.tsx              # Authentication (Sign in / Sign up)
│   │   ├── BudgetManager.tsx         # Expense & financial tracker
│   │   ├── CGPACalculator.tsx        # GPA prediction tool
│   │   ├── CommandPalette.tsx        # Quick navigation palette
│   │   ├── Community.tsx             # Campus chat forum
│   │   ├── CourseManager.tsx         # Academic courses manager
│   │   ├── Dashboard.tsx             # Root dashboard controller
│   │   ├── PomodoroTimer.tsx         # Focus timer component
│   │   ├── ProfileManager.tsx        # Student user settings
│   │   ├── PWAInstallPrompt.tsx      # PWA installation banner
│   │   ├── TaskManager.tsx           # Kanban task board
│   │   └── YearlyTracker.tsx         # Daily study heatmap
│   ├── integrations/                 # Supabase client & auto-generated schemas
│   ├── pages/                        # App page entrypoints
│   ├── App.tsx                       # Main application component
│   └── main.tsx                      # Vite React mounting point
├── index.html                        # Main HTML entry with SEO metadata
├── tailwind.config.ts                # Tailwind CSS configuration
├── vite.config.ts                    # Vite build configuration
└── README.md                         # Project documentation
```

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for details.

<div align="center">
  <sub>Built with ❤️ for students worldwide by <b>Campus Nexus Team</b></sub>
</div>
