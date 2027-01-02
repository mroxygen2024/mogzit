// In-app notifications (NOT-01). Payloads carry no reasons, documents or ID details.
export interface NotificationItem {
  id: string;
  type: 'verification.decision';
  status: 'VERIFIED' | 'REJECTED' | 'RETRY_REQUIRED';
  createdAt: string;
}
