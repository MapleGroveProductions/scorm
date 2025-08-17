# SCORM Converter v0.250817

## Overview

SCORM Converter v0.250817 is a full-stack web application that converts PowerPoint (.pptx) files into SCORM 1.2 compliant e-learning packages with **visually identical HTML/CSS recreations** of slides for interactive training. The application provides a user-friendly interface for uploading PowerPoint presentations, configuring conversion settings, and downloading the resulting SCORM packages that can be deployed to any LMS (Learning Management System).

The system extracts slides from PowerPoint files, creates both high-quality slide images AND interactive HTML/CSS recreations that match the original design exactly, then packages them into engaging SCORM courses with navigation controls, click-to-reveal elements, hover effects, progress tracking, and full LMS compatibility.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

### Version 0.250817 (August 17, 2025)
- **Version Tracking Implementation**: Added version numbering system with format v0.YYMMDD for easy tracking of changes
- **Header Update**: Updated application title to "SCORM Converter v0.250817" in main interface
- **SCORM Player Enhancement**: Added hamburger menu with fullscreen functionality in course player
  - Hamburger menu positioned in bottom right corner of navigation bar
  - Native fullscreen API integration with toggle functionality
  - Click-outside and escape key support for menu interaction
  - Foundation for future accessibility features
- **UI Maximization**: Optimized slide viewing area by removing unnecessary padding and margins
  - Slides now extend edge-to-edge for maximum screen real estate utilization
  - Maintained top progress bar and bottom navigation intact
- **Spacing Consistency**: Achieved perfect visual balance with consistent 8-unit spacing throughout interface

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for client-side routing
- **UI Components**: Radix UI primitives with shadcn/ui component library
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **State Management**: TanStack Query for server state management
- **Form Handling**: React Hook Form with Zod validation
- **Build Tool**: Vite with React plugin

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **File Processing**: Multer for file uploads with size and type validation
- **PowerPoint Processing**: Custom service using JSZip for extracting PPTX content
- **Image Processing**: Sharp library for slide image conversion and optimization
- **SCORM Generation**: Custom service for creating SCORM 1.2 compliant packages
- **Archive Creation**: Archiver library for creating zip packages

### Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **In-Memory Storage**: MemStorage class for development/testing scenarios
- **File Storage**: Local filesystem for temporary files and generated packages
- **Schema Management**: Drizzle Kit for database migrations and schema management

### Authentication and Authorization
- **Current State**: No authentication system implemented
- **Session Management**: Express sessions with cookie-based storage
- **File Access**: Direct file serving with no access controls

### Processing Pipeline
- **Upload Pipeline**: File validation → Temporary storage → Database record creation
- **Conversion Pipeline**: PPTX extraction → Slide processing → Image generation → SCORM packaging
- **Official iLovePDF Library Integration**: Production-ready conversion using official Node.js library:
  1. PPTX → PDF → JPG conversion workflow using library methods
  2. High-quality image output preserving slide fidelity
  3. Free tier: 250 files per month with proper task management
  4. Reliable cloud-based processing with automatic retry logic
- **Real-Time Progress Tracking**: Professional UX with sticky progress indicators:
  1. Sticky progress bar always visible during conversion
  2. Live step updates: Upload → Extract Slides → Generate SCORM → Package & Download
  3. Real-time percentage and slide count display
  4. Completion celebration with green checkmarks and download button
- **Simple Image-Based Training**: Clean SCORM packages with:
  1. Sequential JPG slide display
  2. Navigation controls and progress tracking
  3. Mobile-responsive design
  4. Standard SCORM 1.2 compliance
- **Aspect Ratio Preservation**: Extracts original dimensions and maintains proper proportions
- **Error Handling**: Comprehensive error capture and user feedback

## External Dependencies

### Database Services
- **Neon Database**: PostgreSQL hosting service configured via DATABASE_URL
- **Connection**: @neondatabase/serverless for edge-compatible database connections

### File Processing Libraries
- **LibreOffice**: Production-grade PowerPoint to PDF conversion preserving all elements
- **Poppler (pdftoppm)**: High-quality PDF to image conversion at custom DPI
- **Puppeteer**: Browser-based slide rendering and screenshot capture
- **JSZip**: PowerPoint file extraction and SCORM package creation
- **Sharp**: High-performance image processing, composite layering, and SVG rendering
- **xml2js**: PowerPoint XML parsing for content extraction and positioning
- **Archiver**: Creation of final SCORM zip packages
- **Multer**: Multipart form data handling for file uploads

### Frontend Libraries
- **TanStack Query**: Server state synchronization and caching
- **Radix UI**: Accessible component primitives for complex UI elements
- **Tailwind CSS**: Utility-first CSS framework with custom design system
- **Wouter**: Lightweight client-side routing solution

### Development Tools
- **Vite**: Fast build tool with hot module replacement
- **TypeScript**: Static type checking across frontend and backend
- **ESBuild**: Fast JavaScript bundler for production builds
- **Replit Integration**: Development environment optimizations and runtime error handling