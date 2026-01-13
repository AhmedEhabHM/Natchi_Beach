import axios from "axios";

// get all membership plans

const isProd = typeof window !== "undefined" && !["localhost","127.0.0.1"].includes(window.location.hostname);

const API = axios.create({
  baseURL: (isProd ? "https://natchibeachbkv1.premiumasp.net/api" : "/api").replace(/\/+$/, ""),

  headers: { "Content-Type": "application/json", "Accept": "application/json" },
});

export const getAllMembershipPlans = async () => {
  try {
    const { data } = await API.get("/membership/MembershipCard");
    return data;
  } catch (error) {
    console.error("Error fetching membership plans:", error);
    throw error;
  }
};

// POST - initiate membership transaction
export const initiateMembershipTransaction = async ({ membershipId, amount, callbackUrl, returnUrl }) => {
  try {
    if (!membershipId || membershipId <= 0) throw new Error("Invalid membershipId");
    if (!amount || amount <= 0) throw new Error("Invalid amount");
    const cb = callbackUrl && /^https?:\/\//i.test(callbackUrl) ? callbackUrl : (typeof window !== "undefined" ? `${window.location.origin}/api/payments/callback` : "https://example.com/api/payments/callback");
    const ret = returnUrl && /^https?:\/\//i.test(returnUrl) ? returnUrl : (typeof window !== "undefined" ? `${window.location.origin}/membership/return` : "https://example.com/membership/return");
    const { data } = await API.post("/Transactions/MembershipInitiate", { membershipId, amount, callbackUrl: cb, returnUrl: ret });
    return data;
  } catch (error) {
    console.error("Error initiating membership transaction:", error);
    console.log("Payload sent:", { membershipId, amount });
    throw error;
  }
};

// GET transaction by ID
export const getTransactionById = async (transactionId) => {
  try {
    const { data } = await API.get(`/Transactions/${transactionId}`);
    return data;
  } catch (error) {
    console.error("Error fetching transaction:", error);
    throw error;
  }
};

// APPLY discounts

export const getDiscounts = async ({ membershipData, amount }) => {
  try {
    const { data } = await API.get(`/Discounts/ApplyMemberDiscount`);
    return data;
  } catch (error) {
    console.error("Error fetching transaction:", error);
    throw error;
  }
};
// post membership issue (generate ticket) Step4
export const postMembershipIssue = async (memberId, issueData) => {
  try {
    const { data } = await API.post(
      `/Tickets/generateMemberShioTickets/${memberId}`,
      issueData // لو API محتاج body غير الـ memberId
    );
    return data;
  } catch (error) {
    console.error("Error posting membership issue:", error);
    throw error;
  }
};

export const PostMembershipIssue = async (membershipData) => {
  try {
    const { data } = await API.post("/membership/issue", membershipData);
    console.log("member data:", membershipData);
    console.log("Response from PostMembershipIssue:", data);

    return data;
  } catch (error) {
    if (error.response) {
      // السيرفر رد لكن فيه error
      console.error("Server Error:", error.response.data);
      throw error.response.data;
    } else if (error.request) {
      // مفيش رد من السيرفر
      console.error("No response received:", error.request);
      throw new Error("No response received from server");
    } else {
      // مشكلة في الكود نفسه
      console.error("Error setting up request:", error.message);
      throw new Error(error.message);
    }
  }
};


// GET member by email
export const getMemberByEmail = async (email) => {
  try {
    const { data } = await API.get(`/membership/${email}`);
    return data;
  } catch (error) {
    console.error("Error fetching member by email:", error);
    throw error;
  }
};
