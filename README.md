# SupplyShield – Supply Chain Risk Intelligence and Inventory Monitoring Platform

## 1. Project Overview

SupplyShield is a MERN-stack web application designed to help businesses monitor inventory, manage suppliers, identify supply chain risks, and make informed replenishment decisions.

The platform analyses inventory levels, product demand, supplier reliability, and lead times to identify potential stockout risks and generate reorder recommendations.

It provides a centralized dashboard to monitor inventory health, supplier performance, purchase orders, and important alerts.

## 2. Features and Functionality

### Dashboard
- Overview of inventory and supply chain performance.
- Summary of products, suppliers, purchase orders, and alerts.
- Key inventory and risk metrics.

### Inventory Management
- Add, view, update, and manage inventory products.
- Track current stock, minimum stock, average daily demand, and product prices.
- Monitor inventory availability.

### Supplier Management
- Add, view, update, and manage supplier information.
- Track supplier lead times, on-time delivery rates, and quality ratings.
- Evaluate supplier reliability.

### Risk Intelligence Engine
- Calculate inventory coverage based on current stock and average daily demand.
- Identify potential stockout risks using inventory coverage and supplier lead times.
- Classify inventory risk into HIGH, MEDIUM, and LOW categories.
- Evaluate supplier risk using reliability metrics.

### Reorder Recommendations
- Generate reorder recommendations based on demand, lead time, safety stock, and available inventory.
- Calculate suggested reorder quantities.
- Help prevent stockouts and improve inventory planning.

### Purchase Order Management
- Create and manage purchase orders.
- Track purchase order statuses, including PENDING, APPROVED, ORDERED, DELIVERED, and CANCELLED.
- Calculate purchase order totals.
- Update inventory stock when an order is marked as delivered, while preventing duplicate stock updates.

### Alerts and Notifications
- Identify low-stock products.
- Highlight high stockout risks and supplier risks.
- Track purchase order delays and reorder requirements.
- Avoid duplicate active alerts and resolve alerts when conditions improve.

## 3. Technologies Used

### Frontend
- React.js
- JavaScript
- HTML5
- CSS3
- Vite

### Backend
- Node.js
- Express.js
- REST APIs

### Database
- MongoDB
- Mongoose

### Development Tools
- Visual Studio Code
- Code0 VS Code Extension
- Git and GitHub
- MongoDB Atlas
- Postman / API testing tools

## 4. System Architecture

SupplyShield follows a modular MERN-stack architecture.

```text
                 SupplyShield
                      |
          -------------------------
          |                       |
     React Frontend          Express Backend
          |                       |
     User Interface          REST API Routes
                                  |
                            Controllers
                                  |
                              Services
                                  |
                              Models
                                  |
                              Mongoose
                                  |
                             MongoDB Atlas
```

### Frontend
The React frontend provides the user interface for inventory, supplier, risk intelligence, reorder recommendations, purchase orders, and alerts.

### Backend
The Node.js and Express backend exposes REST APIs and handles application logic, input validation, business workflows, and error handling.

### Database
MongoDB stores application data, including products, suppliers, purchase orders, and alerts. Mongoose is used for database models and interactions.

### Risk Calculation Logic
- **Inventory coverage:** Current stock / Average daily demand.
- **Inventory risk:** Determined by comparing inventory coverage with supplier lead time.
- **Supplier reliability:** Calculated using on-time delivery rate and quality rating.
- **Reorder quantity:** Calculated using expected demand during lead time, safety stock, and current stock.

## 5. Installation and Setup

### Prerequisites
- Node.js and npm installed.
- MongoDB Atlas account or another accessible MongoDB database.
- Git installed.

### Clone the Repository

```bash
git clone https://github.com/mansimane2005/SupplyShield.git
cd SupplyShield
```

### Backend Setup

```bash
cd server
npm install
```

Create a `.env` file inside the `server` directory.

Add your own MongoDB connection string:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string_here
```

Replace the placeholder with your MongoDB connection string.

### Frontend Setup

Open another terminal from the project root:

```bash
cd client
npm install
```

## 6. Running the Application

### Start the Backend

From the `server` directory:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

### Start the Frontend

From the `client` directory:

```bash
npm run dev
```

Open the local frontend URL displayed in the terminal, usually:

```text
http://localhost:5173
```

Make sure the MongoDB connection is configured correctly before starting the application.

## 7. Screenshots 

Suggested screenshots:

- Dashboard
![Overview](image.png)

- Inventory Management
![alt text](image-1.png)

- Supplier Management
![alt text](image-2.png)

- Risk Intelligence
![alt text](image-3.png)  

- Reorder Recommendations
![alt text](image-4.png)

- Purchase Order Management
![alt text](image-5.png)

- Alerts and Notifications
![alt text](image-6.png)

## 8. AI-Assisted Development Experience

Code0, a VS Code extension, was used as an AI-assisted development tool during the project.

It helped in understanding the existing codebase, reviewing backend implementation, analysing error-handling and validation logic, and examining testing and business workflows.

The development process involved independently reviewing the suggestions and verifying application behaviour rather than relying entirely on AI-generated conclusions.

The final implementation and project behaviour were reviewed through the development and debugging process.

## 9. Specific Development Activities Using Code0

### Activity 1: Project Architecture and Codebase Analysis
- Used Code0 to analyse the project folder structure and application architecture.
- Reviewed the React frontend, Express backend, API routes, controllers, services, and MongoDB models.
- Examined how frontend components communicate with backend APIs.
- Independently verified the project structure and application workflows.

**Outcome:** Improved understanding of the application's architecture and the interaction between its components.

### Activity 2: Backend Error Handling and Input Validation Analysis
- Used Code0 to review backend validation and error-handling implementation.
- Analysed handling of duplicate records, invalid inputs, invalid ObjectIds, missing records, and unexpected server errors.
- Reviewed how errors are passed through controllers and middleware.
- Independently examined the relevant implementation and existing test coverage.

**Outcome:** Identified potential improvement areas and gained a better understanding of backend validation and error handling.

### Activity 3: Test Coverage and Business Workflow Analysis
- Used Code0 to review the existing test files and backend testing configuration.
- Analysed major business workflows involving inventory, suppliers, risk assessment, reorder recommendations, and purchase orders.
- Reviewed potential testing gaps and areas requiring additional validation.
- Independently considered database safety and the need for an isolated test database when running tests that modify data.

**Outcome:** Developed a clearer understanding of the existing test coverage, business workflows, and additional testing considerations.

---

## Project Repository

GitHub: https://github.com/mansimane2005/SupplyShield

## Security Note

The application uses environment variables to configure sensitive database credentials. The actual `.env` file is excluded from version control. Developers running the project must provide their own MongoDB connection string.

## Future Enhancements

- Role-based authentication and access control.
- Advanced demand forecasting.
- Interactive inventory analytics and reporting.
- Automated supplier performance tracking.
- Email-based alert notifications.
- Cloud deployment and production monitoring.
