import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { Task } from '../models/Task.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Document } from '../models/Document.js';
import { Notification } from '../models/Notification.js';
import { ROLES, TASK_STATUSES } from '../utils/constants.js';
import { asyncHandler, sendSuccess } from '../utils/http.js';

function formatStatusCounts(aggRows) {
  const map = new Map(aggRows.map((row) => [row._id, row.count]));
  return TASK_STATUSES.map((status) => ({ status, count: map.get(status) || 0 }));
}

export const getHrAnalytics = asyncHandler(async (req, res) => {
  const now = new Date();

  const [
    totalEmployees,
    totalDepartments,
    activeTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    pendingLeaves,
    totalDocuments,
    statusBreakdown,
    deptTaskAgg,
  ] = await Promise.all([
    User.countDocuments({ isActive: true, role: { $ne: ROLES.HR_ADMIN } }),
    Department.countDocuments({ isActive: true }),
    Task.countDocuments({ status: 'In Progress' }),
    Task.countDocuments({ status: 'Completed' }),
    Task.countDocuments({ status: { $in: ['To Do', 'Under Review', 'Revision Requested'] } }),
    Task.countDocuments({ status: { $ne: 'Completed' }, deadline: { $lt: now } }),
    LeaveRequest.countDocuments({ status: 'Pending' }),
    Document.countDocuments(),
    Task.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.aggregate([
      {
        $group: {
          _id: '$departmentId',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: 'departments',
          localField: '_id',
          foreignField: '_id',
          as: 'department',
        },
      },
      { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          departmentName: { $ifNull: ['$department.name', 'Unassigned'] },
          total: 1,
          completed: 1,
        },
      },
    ]),
  ]);

  sendSuccess(res, {
    summary: {
      totalEmployees,
      totalDepartments,
      activeTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      pendingLeaves,
      totalDocuments,
    },
    statusDistribution: formatStatusCounts(statusBreakdown),
    departmentProgress: deptTaskAgg,
  });
});

export const getManagerAnalytics = asyncHandler(async (req, res) => {
  const now = new Date();
  const teamFilter = {
    isActive: true,
    role: ROLES.EMPLOYEE,
    $or: [
      { managerId: req.user._id },
      ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
    ],
  };

  const taskScope = {
    $or: [
      { createdBy: req.user._id },
      ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
    ],
  };

  const teamMembers = await User.find(teamFilter).select('_id fullName jobTitle').lean();
  const teamMemberIds = teamMembers.map((m) => m._id);

  const [
    assignedTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    underReviewTasks,
    pendingLeaves,
    statusBreakdown,
    teamTasks,
  ] = await Promise.all([
    Task.countDocuments(taskScope),
    Task.countDocuments({ ...taskScope, status: 'Completed' }),
    Task.countDocuments({ ...taskScope, status: { $in: ['To Do', 'In Progress', 'Revision Requested'] } }),
    Task.countDocuments({ ...taskScope, status: { $ne: 'Completed' }, deadline: { $lt: now } }),
    Task.countDocuments({ ...taskScope, status: 'Under Review' }),
    LeaveRequest.countDocuments({ status: 'Pending', employeeId: { $in: teamMemberIds } }),
    Task.aggregate([{ $match: taskScope }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.find(taskScope).select('assignedTo status').lean(),
  ]);

  const memberStats = teamMembers.map((member) => {
    const idStr = member._id.toString();
    const memberTasks = teamTasks.filter((t) =>
      (t.assignedTo || []).some((a) => a.toString() === idStr)
    );
    const done = memberTasks.filter((t) => t.status === 'Completed').length;
    return {
      name: member.fullName,
      assigned: memberTasks.length,
      completed: done,
      pending: memberTasks.length - done,
    };
  });

  sendSuccess(res, {
    summary: {
      teamMembers: teamMembers.length,
      assignedTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      underReviewTasks,
      pendingLeaves,
    },
    statusDistribution: formatStatusCounts(statusBreakdown),
    memberProductivity: memberStats,
  });
});

export const getEmployeeAnalytics = asyncHandler(async (req, res) => {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const myFilter = { assignedTo: req.user._id };

  const [
    totalAssigned,
    completedTasks,
    pendingTasks,
    overdueTasks,
    upcomingDeadlines,
    recentNotifications,
    myLeavesPending,
    statusBreakdown,
  ] = await Promise.all([
    Task.countDocuments(myFilter),
    Task.countDocuments({ ...myFilter, status: 'Completed' }),
    Task.countDocuments({ ...myFilter, status: { $ne: 'Completed' } }),
    Task.countDocuments({ ...myFilter, status: { $ne: 'Completed' }, deadline: { $lt: now } }),
    Task.find({
      ...myFilter,
      status: { $ne: 'Completed' },
      deadline: { $gte: now, $lte: nextWeek },
    })
      .select('title priority status deadline progress')
      .sort({ deadline: 1 })
      .limit(5),
    Notification.find({ recipientId: req.user._id }).sort({ createdAt: -1 }).limit(5),
    LeaveRequest.countDocuments({ employeeId: req.user._id, status: 'Pending' }),
    Task.aggregate([{ $match: myFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  sendSuccess(res, {
    summary: {
      totalAssigned,
      completedTasks,
      pendingTasks,
      overdueTasks,
      myLeavesPending,
    },
    upcomingDeadlines,
    recentNotifications,
    statusDistribution: formatStatusCounts(statusBreakdown),
  });
});
