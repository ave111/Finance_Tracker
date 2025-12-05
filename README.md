# Finance Tracker - SMS-Based Personal Finance App

A cross-platform mobile finance tracker built with Expo/React Native that automatically detects transactions from Indian bank SMS messages and provides comprehensive income, expense, and investment tracking.

## 🌟 Features

### Core Functionality
- **📱 SMS Transaction Detection** - Automatically parse bank SMS from Indian banks (HDFC, SBI, ICICI, Axis, PhonePe, GooglePay, Paytm)
- **💰 Manual Entry** - Add income, expense, and investment transactions manually
- **📊 Dashboard** - View monthly totals with custom date range selection
- **📈 Category Tracking** - Predefined + custom categories for expenses and investments
- **💾 Data Persistence** - MongoDB backend for reliable data storage
- **📤 CSV Export** - Export all transactions to CSV format
- **🔐 Privacy First** - All data stored locally, no external data transmission

## 🚀 Quick Start

### Access the App
- **Web Preview**: https://expense-reader-1.preview.emergentagent.com
- **Backend API**: http://localhost:8001/api
- **Mobile**: Scan QR code in Expo Go app

### Test the Backend
```bash
# Create sample entries
curl -X POST http://localhost:8001/api/entries \
  -H "Content-Type: application/json" \
  -d '{"type": "INCOME", "merchant": "Salary", "amount": 75000.00, "date": "2025-01-01", "source": "manual"}'

# View dashboard
curl -X GET "http://localhost:8001/api/dashboard?start_date=2025-01-01&end_date=2025-01-31"
```

# Stack Details

Frontend: Expo + React Native + Expo Router
Backend: FastAPI + MongoDB
