import axios from "axios";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function predictPerformance(formData) {
  const { data } = await axios.post(`${BASE}/predict`, formData);
  return data;
}

export async function getBurnout(formData) {
  const { data } = await axios.post(`${BASE}/burnout`, formData);
  return data;
}

export async function getAnalytics() {
  const { data } = await axios.get(`${BASE}/analytics`);
  return data;
}

export async function healthCheck() {
  const { data } = await axios.get(`${BASE}/health`);
  return data;
}

export async function generateDailyPlan(payload) {
  const { data } = await axios.post(`${BASE}/planner/generate`, payload);
  return data;
}

export async function getAssessments() {
  const { data } = await axios.get(`${BASE}/assessments`);
  return data;
}

export async function saveAssessment(record) {
  const { data } = await axios.post(`${BASE}/assessments`, record);
  return data;
}

export async function getGamification() {
  const { data } = await axios.get(`${BASE}/gamification`);
  return data;
}

export async function logStudyActivity(payload) {
  const { data } = await axios.post(`${BASE}/logs`, payload);
  return data;
}

export async function generateQuiz(payload) {
  const { data } = await axios.post(`${BASE}/quiz`, payload);
  return data;
}

export async function sendChatMessage(message, history, context) {
  const { data } = await axios.post(`${BASE}/chat`, { message, history, context });
  return data;
}
