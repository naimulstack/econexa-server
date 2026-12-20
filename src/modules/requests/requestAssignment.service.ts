import { Types } from "mongoose";
import { UserProfile } from "../users/userProfile.model.js";
import { CollectionRequest } from "./collectionRequest.model.js";

// Requests in these statuses count toward an operator's active workload.
// COMPLETED, CANCELLED and REJECTED are terminal and excluded.
export const PENDING_WORKLOAD_STATUSES = [
  "APPROVED",
  "PICKUP_ASSIGNED",
  "SCHEDULED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
] as const;

// Statuses from which an admin can assign or reassign an operator.
export const ASSIGNABLE_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "PICKUP_ASSIGNED",
  "SCHEDULED",
] as const;

interface OperatorCandidate {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  assignedAreaId?: Types.ObjectId | null;
  createdAt?: Date;
}

export const getPendingWorkloadMap = async (
  operatorIds?: Types.ObjectId[],
): Promise<Map<string, number>> => {
  if (operatorIds && operatorIds.length === 0) {
    return new Map();
  }

  const match: Record<string, unknown> = {
    operatorId: operatorIds ? { $in: operatorIds } : { $ne: null },
    status: { $in: PENDING_WORKLOAD_STATUSES },
  };

  const rows = await CollectionRequest.aggregate<{
    _id: Types.ObjectId;
    count: number;
  }>([
    { $match: match },
    { $group: { _id: "$operatorId", count: { $sum: 1 } } },
  ]);

  return new Map(rows.map((row) => [row._id.toString(), row.count]));
};

export const getOperatorPendingWorkload = async (
  operatorId: string,
): Promise<number> => {
  return CollectionRequest.countDocuments({
    operatorId: new Types.ObjectId(operatorId),
    status: { $in: PENDING_WORKLOAD_STATUSES },
  });
};

export const findBestOperatorForArea = async (
  areaId: Types.ObjectId,
): Promise<{ operator: OperatorCandidate; pendingWorkload: number } | null> => {
  const candidates = (await UserProfile.find({
    role: "OPERATOR",
    isActive: true,
    assignedAreaId: areaId,
  })
    .select("name email phone assignedAreaId createdAt")
    .lean()) as unknown as OperatorCandidate[];

  if (candidates.length === 0) {
    return null;
  }

  const workloadMap = await getPendingWorkloadMap(
    candidates.map((candidate) => candidate._id),
  );

  candidates.sort((a, b) => {
    const workloadDiff =
      (workloadMap.get(a._id.toString()) ?? 0) -
      (workloadMap.get(b._id.toString()) ?? 0);

    if (workloadDiff !== 0) {
      return workloadDiff;
    }

    return (
      new Date(a.createdAt ?? 0).getTime() -
      new Date(b.createdAt ?? 0).getTime()
    );
  });

  const best = candidates[0];

  return {
    operator: best,
    pendingWorkload: workloadMap.get(best._id.toString()) ?? 0,
  };
};
