# Afterschool Club - Backend (Express.js & MongoDB)

**Student ID:** M01026868  
**Module:** CST3144 Full Stack Development

## Project Overview
This repository contains the backend infrastructure for the Afterschool Club web application. It is a RESTful API built with Node.js and Express.js, serving data to the Vue.js frontend and storing persistent data in a MongoDB Atlas cluster.

## Live Links
*   **Live Backend API (Lessons Route):** [https://m01026868-afterschool.onrender.com/lessons](https://m01026868-afterschool.onrender.com/lessons)
*   **Live Frontend Application:** [https://saad-malik4053.github.io/M01026868-afterschool-frontend/](https://saad-malik4053.github.io/M01026868-afterschool-frontend/)
*   **Frontend Repository:** [https://github.com/saad-malik4053/M01026868-afterschool-frontend](https://github.com/saad-malik4053/M01026868-afterschool-frontend)

## API Endpoints
*   `GET /lessons` - Retrieves all available lessons.
*   `PUT /lessons/:id` - Updates any attribute of a specific lesson (used for updating available spaces).
*   `POST /orders` - Creates a new order and saves it to the database.
*   `GET /images/:filename` - Custom static file middleware for serving lesson images.

### Challenge Task Endpoints
*   `GET /lessons/search?q=term` - Searches for lessons across all attributes using MongoDB aggregation.
*   `GET /teachers` - Retrieves a list of all teachers.
*   `GET /teachers/:id/lessons` - Retrieves all lessons associated with a specific teacher.
*   `GET /enrolment/:lessonId` - Calculates and returns the total number of purchased slots for a given lesson using aggregation.

## Technologies Used
*   Node.js
*   Express.js
*   MongoDB Atlas (Native Node.js Driver)
*   Render (Hosting)

## Local Setup Instructions
1. Clone the repository to your local machine.
2. Run `npm install` to install all required dependencies.
3. Create a `.env` file in the root directory and add your MongoDB connection string:
   ```env
   MONGODB_URI=your_mongodb_atlas_connection_string
   PORT=3000
