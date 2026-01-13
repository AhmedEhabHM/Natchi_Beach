import { apiFetch } from "../apiClient";



// enums mapping
export const ServiceCategory = { ladies: 0, men: 1, couple: 2, couples: 2 };

// 1) Create Order: POST /api/Orders
export async function createOrder({ email, fullName, country, idNumber, serviceKey, chosenDate, persons }) {
  // API expects key "billingFUllName" (double capital FU per your backend)
  const body = {
    email,
    billingFUllName: fullName, // <-- keep exact casing your API expects
    country,
    idNumber,
    orderItems: [{
      serviceCategory: ServiceCategory[serviceKey], // ladies→0, men→1, couples→2
      bookingDate: `${chosenDate}T10:00:00Z`,       // your prompt uses 10:00Z
      personNumber: persons
    }]
  };
  return apiFetch("/api/Orders", { method: "POST", body: JSON.stringify(body) });
}

// 2) Apply Discount: POST /api/Discounts/apply
export async function applyDiscount({ code, amount, orderId }) {
  const body = { code, amount: Number(amount || 0), orderId };
  return apiFetch("/api/Discounts/apply", { method: "POST", body: JSON.stringify(body) });
}

// 3) Initiate Payment: POST /api/Transactions/Orderinitiate
export async function initiatePayment({ orderId, amount, callbackUrl, returnUrl }) {
  const body = { orderId, amount: Number(amount || 0), callbackUrl, returnUrl };
  return apiFetch("/api/Transactions/Orderinitiate", { method: "POST", body: JSON.stringify(body) });
}

// 4) Check Status: GET /api/Transactions/order/{orderId}
export async function getOrderTransactions(orderId) {
  return apiFetch(`/api/Transactions/order/${orderId}`, { method: "GET" });
}

// 5) Generate Ticket: POST /api/Tickets/generate/{orderId}
export async function generateTickets({ orderId, email, deliveryMethod = 0 }) {
  const body = { email, deliveryMethod }; // 0 = Email
  return apiFetch(`/api/Tickets/generate/${orderId}`, { method: "POST", body: JSON.stringify(body) });
}