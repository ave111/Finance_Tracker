from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from bson import ObjectId
import re

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Helper function to convert ObjectId to string
def serialize_doc(doc):
    if doc and '_id' in doc:
        doc['_id'] = str(doc['_id'])
    return doc

# Models
class Entry(BaseModel):
    type: str  # INCOME, EXPENSE, INVESTMENT
    merchant: str
    amount: float
    date: str  # ISO date string
    category: Optional[str] = None
    note: Optional[str] = None
    source: str = "manual"  # manual or sms
    createdAt: str = Field(default_factory=lambda: datetime.utcnow().isoformat())

class EntryResponse(Entry):
    id: str

class MerchantMapping(BaseModel):
    merchant_normalized: str
    mapped_type: str  # EXPENSE or INVESTMENT
    category: Optional[str] = None
    lastSeen: str = Field(default_factory=lambda: datetime.utcnow().isoformat())

class MerchantMappingResponse(MerchantMapping):
    id: str

class SMSParseRequest(BaseModel):
    sms_messages: List[dict]  # [{"sender": str, "body": str, "date": str}]

class ParsedTransaction(BaseModel):
    merchant: str
    amount: float
    date: str
    type: str  # credit or debit
    original_sms: str
    confidence: str  # high, medium, low

class DashboardSummary(BaseModel):
    total_income: float
    total_expense: float
    total_investment: float
    income_count: int
    expense_count: int
    investment_count: int
    expense_by_category: dict
    investment_by_category: dict

# SMS Parsing Logic for Indian Banks
def parse_indian_sms(sms_body: str, sender: str, date: str) -> Optional[ParsedTransaction]:
    """Parse SMS from Indian banks and payment apps"""
    
    # Normalize the SMS body
    body = sms_body.upper()
    
    # Check if it's a financial SMS
    financial_keywords = ['DEBITED', 'CREDITED', 'PAID', 'RECEIVED', 'SPENT', 'INR', 'RS', 'RUPEES', 'TRANSACTION', 'UPI', 'IMPS', 'NEFT']
    if not any(keyword in body for keyword in financial_keywords):
        return None
    
    # Extract amount
    amount_patterns = [
        r'(?:INR|RS\.?|₹)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?)',
        r'([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?)\s*(?:INR|RS|RUPEES)',
        r'(?:DEBITED|CREDITED|PAID|RECEIVED)\s+(?:WITH\s+)?(?:INR|RS\.?|₹)?\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?)',
    ]
    
    amount = None
    for pattern in amount_patterns:
        match = re.search(pattern, body)
        if match:
            amount_str = match.group(1).replace(',', '')
            amount = float(amount_str)
            break
    
    if not amount:
        return None
    
    # Detect transaction type (credit or debit)
    credit_keywords = ['CREDITED', 'DEPOSITED', 'RECEIVED', 'REFUND', 'CREDITED TO']
    debit_keywords = ['DEBITED', 'PAID', 'SPENT', 'PURCHASE', 'WITHDRAWN', 'SENT TO', 'PAYMENT OF']
    
    is_credit = any(keyword in body for keyword in credit_keywords)
    is_debit = any(keyword in body for keyword in debit_keywords)
    
    if is_credit:
        trans_type = 'credit'
    elif is_debit:
        trans_type = 'debit'
    else:
        # Try to infer from context
        trans_type = 'debit'  # Default to debit
    
    # Extract merchant/source
    merchant = "Unknown"
    
    # Try to extract merchant from common patterns
    merchant_patterns = [
        r'(?:TO|FROM|AT)\s+([A-Z][A-Z\s&\.]+?)(?:\s+ON|\s+UPI|\s+A/C|\s+INFO|$)',
        r'UPI-([A-Z][A-Z\s]+?)(?:\s+|$)',
        r'(?:PHONEPE|GOOGLEPAY|PAYTM|GPAY)\s*-?\s*([A-Z][A-Z\s]+?)(?:\s+|$)',
    ]
    
    for pattern in merchant_patterns:
        match = re.search(pattern, body)
        if match:
            merchant = match.group(1).strip()
            break
    
    # If still unknown, try to extract from sender
    if merchant == "Unknown":
        # Clean sender name
        if sender.startswith('VK-'):
            merchant = sender.replace('VK-', '').replace('BK-', '').strip()
        else:
            merchant = sender
    
    # Confidence level
    confidence = "high" if amount and is_credit != is_debit else "medium"
    
    return ParsedTransaction(
        merchant=merchant,
        amount=amount,
        date=date,
        type=trans_type,
        original_sms=sms_body,
        confidence=confidence
    )

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Finance Tracker API", "version": "1.0"}

# Entry endpoints
@api_router.post("/entries", response_model=EntryResponse)
async def create_entry(entry: Entry):
    entry_dict = entry.dict()
    result = await db.entries.insert_one(entry_dict)
    entry_dict['id'] = str(result.inserted_id)
    return entry_dict

@api_router.get("/entries", response_model=List[EntryResponse])
async def get_entries(
    type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    query = {}
    if type:
        query['type'] = type
    if start_date or end_date:
        query['date'] = {}
        if start_date:
            query['date']['$gte'] = start_date
        if end_date:
            query['date']['$lte'] = end_date
    
    entries = await db.entries.find(query).sort('date', -1).to_list(1000)
    return [{'id': str(e['_id']), **{k: v for k, v in e.items() if k != '_id'}} for e in entries]

@api_router.get("/entries/{entry_id}", response_model=EntryResponse)
async def get_entry(entry_id: str):
    try:
        entry = await db.entries.find_one({"_id": ObjectId(entry_id)})
        if not entry:
            raise HTTPException(status_code=404, detail="Entry not found")
        return {'id': str(entry['_id']), **{k: v for k, v in entry.items() if k != '_id'}}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@api_router.put("/entries/{entry_id}", response_model=EntryResponse)
async def update_entry(entry_id: str, entry: Entry):
    try:
        entry_dict = entry.dict()
        result = await db.entries.update_one(
            {"_id": ObjectId(entry_id)},
            {"$set": entry_dict}
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=404, detail="Entry not found")
        return {'id': entry_id, **entry_dict}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@api_router.delete("/entries/{entry_id}")
async def delete_entry(entry_id: str):
    try:
        result = await db.entries.delete_one({"_id": ObjectId(entry_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Entry not found")
        return {"message": "Entry deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# Merchant mapping endpoints
@api_router.post("/merchant-mappings", response_model=MerchantMappingResponse)
async def create_merchant_mapping(mapping: MerchantMapping):
    # Check if mapping already exists
    existing = await db.merchant_mappings.find_one({"merchant_normalized": mapping.merchant_normalized})
    if existing:
        # Update existing
        await db.merchant_mappings.update_one(
            {"merchant_normalized": mapping.merchant_normalized},
            {"$set": mapping.dict()}
        )
        return {'id': str(existing['_id']), **mapping.dict()}
    else:
        # Create new
        result = await db.merchant_mappings.insert_one(mapping.dict())
        return {'id': str(result.inserted_id), **mapping.dict()}

@api_router.get("/merchant-mappings", response_model=List[MerchantMappingResponse])
async def get_merchant_mappings():
    mappings = await db.merchant_mappings.find().to_list(1000)
    return [{'id': str(m['_id']), **{k: v for k, v in m.items() if k != '_id'}} for m in mappings]

@api_router.get("/merchant-mappings/{merchant}", response_model=MerchantMappingResponse)
async def get_merchant_mapping(merchant: str):
    mapping = await db.merchant_mappings.find_one({"merchant_normalized": merchant})
    if not mapping:
        raise HTTPException(status_code=404, detail="Mapping not found")
    return {'id': str(mapping['_id']), **{k: v for k, v in mapping.items() if k != '_id'}}

# SMS parsing endpoint
@api_router.post("/parse-sms", response_model=List[ParsedTransaction])
async def parse_sms(request: SMSParseRequest):
    parsed_transactions = []
    
    for sms in request.sms_messages:
        result = parse_indian_sms(sms.get('body', ''), sms.get('sender', ''), sms.get('date', ''))
        if result:
            parsed_transactions.append(result)
    
    return parsed_transactions

# Dashboard endpoint
@api_router.get("/dashboard", response_model=DashboardSummary)
async def get_dashboard(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    query = {}
    if start_date or end_date:
        query['date'] = {}
        if start_date:
            query['date']['$gte'] = start_date
        if end_date:
            query['date']['$lte'] = end_date
    
    # Get all entries
    entries = await db.entries.find(query).to_list(10000)
    
    # Calculate totals
    total_income = sum(e['amount'] for e in entries if e['type'] == 'INCOME')
    total_expense = sum(e['amount'] for e in entries if e['type'] == 'EXPENSE')
    total_investment = sum(e['amount'] for e in entries if e['type'] == 'INVESTMENT')
    
    income_count = len([e for e in entries if e['type'] == 'INCOME'])
    expense_count = len([e for e in entries if e['type'] == 'EXPENSE'])
    investment_count = len([e for e in entries if e['type'] == 'INVESTMENT'])
    
    # Group by category
    expense_by_category = {}
    investment_by_category = {}
    
    for entry in entries:
        if entry['type'] == 'EXPENSE':
            category = entry.get('category', 'Other')
            expense_by_category[category] = expense_by_category.get(category, 0) + entry['amount']
        elif entry['type'] == 'INVESTMENT':
            category = entry.get('category', 'Other')
            investment_by_category[category] = investment_by_category.get(category, 0) + entry['amount']
    
    return DashboardSummary(
        total_income=total_income,
        total_expense=total_expense,
        total_investment=total_investment,
        income_count=income_count,
        expense_count=expense_count,
        investment_count=investment_count,
        expense_by_category=expense_by_category,
        investment_by_category=investment_by_category
    )

# Export endpoint
@api_router.get("/export-csv")
async def export_csv(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    query = {}
    if start_date or end_date:
        query['date'] = {}
        if start_date:
            query['date']['$gte'] = start_date
        if end_date:
            query['date']['$lte'] = end_date
    
    entries = await db.entries.find(query).sort('date', -1).to_list(10000)
    
    # Create CSV content
    csv_lines = ['Date,Type,Merchant,Amount,Category,Note,Source']
    for entry in entries:
        line = f"{entry.get('date', '')},{entry.get('type', '')},{entry.get('merchant', '')},{entry.get('amount', 0)},{entry.get('category', '')},{entry.get('note', '')},{entry.get('source', '')}"
        csv_lines.append(line)
    
    csv_content = '\n'.join(csv_lines)
    
    return {"csv_content": csv_content}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
