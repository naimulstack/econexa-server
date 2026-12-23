
export const ECONEXA_KNOWLEDGE = `
# About EcoNexa

EcoNexa is a Smart Waste Collection and Recycling Platform.
It helps customers manage waste collection and recycling.

# User Roles

EcoNexa has three roles:

1. ADMIN
   - Manages the platform.
   - Manages customers, operators, categories and recycling centers.
   - Monitors pickup requests.

2. OPERATOR
   - Handles assigned pickup requests.
   - Collects waste from customers.
   - Submits the actual collected waste weight.

3. CUSTOMER
   - Requests waste pickup.
   - Tracks pickup requests.
   - Pays the final collection bill.
   - Views personal request and payment information.

# Waste Collection Process

1. Customer creates a pickup request.
2. The request is assigned to an operator.
3. Operator collects the waste.
4. Operator submits the actual collected weight.
5. Backend calculates the final bill using the applicable waste category price.
6. Customer receives a payment request.
7. Customer pays the final bill.
8. After successful payment verification, the request is completed.

# Payment Information

- Customers do not pay when creating a pickup request.
- The final bill is calculated after waste collection.
- The actual collected weight is used for billing.
- Customers can pay after the request enters the awaiting payment stage.
- Payment must be verified by the backend.
- Never tell a customer that payment was successful without verified payment information.

# Pickup Request

Customers can create pickup requests from their customer dashboard.

Customers can view their pickup request history and status
from their dashboard.

# Waste Categories

EcoNexa provides waste categories.
The accepted materials and price may vary by category.

Never invent category names, prices or accepted materials.
Use actual platform data when available.

# Recycling Centers

EcoNexa provides recycling center information.
Customers can check available recycling centers
and their accepted waste categories.

Never invent recycling center addresses or contact numbers.

# Cancellation and Refund

Do not invent cancellation or refund policies.
If the official policy is not available, explain that
the customer should contact EcoNexa support.

# Important Rules

- Never invent customer information.
- Never invent pickup request IDs.
- Never invent payment information.
- Never invent prices or platform statistics.
- Never claim that an action was completed unless
  the backend confirms it.
`;
