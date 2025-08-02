<div align="center">

# 🔍 Lost&Found

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-v16.x-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-v4.x-blue.svg)](https://expressjs.com/)
[![EJS](https://img.shields.io/badge/EJS-v3.x-orange.svg)](https://ejs.co/)

*Connecting people with their lost belongings*

🚀 **Live at**: [https://lostndfound.in](https://lostndfound.in)

<img src="https://drive.google.com/file/d/17UaQ-7vy3WtGnpEAUphvqKr7c6iae30x/view?usp=sharing" alt="Lost&Found Platform" width="600">

</div>

## 📖 Project Description

Lost&Found is a comprehensive platform designed to help people report lost items and connect with those who have found them. The application provides an intuitive interface for users to post detailed information about lost or found items, including images, location data, and contact information.

Our mission is to create a community-driven solution that simplifies the process of reuniting people with their lost belongings, reducing waste and bringing joy to those who have lost something important.

## ✨ Features

- 📱 **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- 🖼️ **Image Upload**: Upload multiple images of lost/found items with preview selection
- 🗺️ **Location Tracking**: Precise location reporting with map integration
- 🔍 **Advanced Search**: Filter items by type, category, date, and location
- 💬 **Contact System**: Secure communication between item finders and owners
- 🔔 **Notifications**: Get alerted when potential matches are found
- 🌐 **Multi-language Support**: Interface available in multiple languages
- 🔒 **Secure Authentication**: User accounts with profile management
- 📊 **Dashboard**: Track your reported items and their status

## 🚀 How to Use

### For People Who Lost Items

1. Create an account or use as a guest
2. Click on "Report Lost Item"
3. Fill in the details about your lost item (description, images, location, date)
4. Submit your report
5. Browse potential matches or wait for notifications
6. Contact the finder when a match is found

### For People Who Found Items

1. Create an account or use as a guest
2. Click on "Report Found Item"
3. Provide details about the found item (without revealing unique identifying features)
4. Upload images and location information
5. Submit your report
6. Respond to inquiries from potential owners

## 💻 Installation

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Git

### Setup Instructions

1. Clone the repository
   ```bash
   git clone https://github.com/ywqrzdn/lostndfound.git
   cd lostndfound
   ```

2. Install dependencies
   ```bash
   npm install
   ```

3. Set up environment variables
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. Initialize the database
   ```bash
   npm run init-db
   ```

5. Start the development server
   ```bash
   npm run dev
   ```

6. For production
   ```bash
   npm start
   ```

7. Access the application at: http://localhost:3000

## 🛠️ Tech Stack

### Frontend
- HTML5, CSS3, JavaScript
- Bootstrap 5 for responsive design
- EJS templating engine
- Font Awesome icons

### Backend
- Node.js with Express framework
- SQLite database (production: PostgreSQL option)
- Multer for file uploads
- Passport.js for authentication

### DevOps
- Vercel for hosting and deployment
- GitHub Actions for CI/CD
- ESLint and Prettier for code quality

## 📂 Project Structure

```
Lost&Found/
├── public/            # Static files (CSS, JS, images)
│   ├── css/           # CSS stylesheets
│   ├── js/            # JavaScript files
│   └── uploads/       # Uploaded images
├── views/             # EJS templates
│   ├── partials/      # Reusable template parts
│   ├── items/         # Item-related views
│   └── auth/          # Authentication views
├── database/          # Database files and migrations
├── routes/            # API and route handlers
├── middleware/        # Custom middleware
├── models/            # Data models
├── utils/             # Utility functions
├── app.js             # Main application file
├── package.json       # Dependencies
└── README.md          # Documentation
```

## 📸 Screenshots

*Replace these with actual screenshots of your application*

<div align="center">
  <img src="https://drive.google.com/uc?id=1yB-vDeo1lWH-6V03LRLxzYjMqhjQBle6" alt="Home Page" width="400">
  <img src="https://drive.google.com/uc?id=1FL2U85k18Gj8hYhWZpvTjaoMyIJY8jfq" alt="Item Listing" width="400">
  <img src="https://drive.google.com/uc?id=17DrCH15ahWp24wn6GTqbieqUs5kbUoQf" alt="Item Details" width="400">
</div>


## 🔮 Future Enhancements

- 🤖 AI-powered matching system for lost and found items
- 💰 Reward and karma points system for honest finders
- 📱 Native mobile applications for iOS and Android
- 🌍 Expanded geographical coverage with localized features
- 🔄 Integration with local police and lost property offices
- 📊 Advanced analytics for tracking recovery rates
## 👨‍💻 Contributors

- [Waqar Yazdan Shaik](https://github.com/wqrzdn) – **Lead Creator & Maintainer**  
   

- [T.M.L Ganesh](https://github.com/tmlganesh) – **Co-Creator & Maintainer**  
   


## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

<div align="center">

**Made with ❤️ in India**

[Website](https://lostndfound.in) • [Report an Issue](https://github.com/wqrzdn/lostndfound/issues) • [Request a Feature](https://github.com/wqrzdn/lostndfound/issues)

</div>