import { Request, Response } from "express";
import { UserService } from "./user.service";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";
import pick from "../../../shared/pick";
import { userFilterableFields } from "./user.constants";
import { IAuthUser } from "../../interfaces/common";

const createAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.createAdmin(req);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Admin created successfully!",
    data: result,
  });
});

const createGuide = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.createGuide(req);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Guide created successfully!",
    data: result,
  });
});

const getAllUsers = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, userFilterableFields);
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"]);
  const result = await UserService.getAllUsers(filters, options);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Users retrieved successfully!",
    meta: result.meta,
    data: result.data,
  });
});

const getSingleUser = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  if (!id) {
    throw new Error("User ID is required");
  }
  const result = await UserService.getSingleUser(id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User retrieved successfully!",
    data: result,
  });
});

const getPublicUser = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  if (!id) {
    throw new Error("User ID is required");
  }
  const result = await UserService.getPublicUser(id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Public user retrieved successfully!",
    data: result,
  });
});

const getMyProfile = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const result = await UserService.getMyProfile(req.user);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Profile retrieved successfully!",
      data: result,
    });
  }
);

const updateMyProfile = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const result = await UserService.updateMyProfile(req.user, req);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Profile updated successfully!",
      data: result,
    });
  }
);

const updateUser = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const id = req.params.id as string;
    if (!id) {
      throw new Error("User ID is required");
    }
    const result = await UserService.updateUser(id, req, req.user as IAuthUser);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "User updated successfully!",
      data: result,
    });
  }
);


const changeUserStatus = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const { id } = req.params;
    const result = await UserService.changeUserStatus(
      id as string,
      req.body.status,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "User status updated!",
      data: result,
    });
  }
);

const changeUserRole = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const { id } = req.params;
    const result = await UserService.changeUserRole(
      id as string,
      req.body.role,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "User role updated!",
      data: result,
    });
  }
);

const softDeleteUser = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const { id } = req.params;
    const result = await UserService.softDeleteUser(
      id as string,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "User soft deleted successfully!",
      data: result,
    });
  }
);

const hardDeleteUser = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const { id } = req.params;
    const result = await UserService.hardDeleteUser(
      id as string,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "User hard deleted successfully!",
      data: result,
    });
  }
);

const getPublicGuides = catchAsync(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit) || 12;
  const result = await UserService.getPublicGuides(limit);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Guides retrieved successfully!",
    data: result,
  });
});

const requestGuideVerification = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const result = await UserService.requestGuideVerification(
      req.user as IAuthUser,
      req.body.note
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Verification request submitted!",
      data: result,
    });
  }
);

const verifyGuide = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const { id } = req.params;
    const result = await UserService.verifyGuide(
      id as string,
      req.body.status,
      req.body.note,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Guide verification status updated!",
      data: result,
    });
  }
);

export const UserController = {
  createAdmin,
  createGuide,
  getAllUsers,
  getSingleUser,
  getPublicUser,
  getPublicGuides,
  requestGuideVerification,
  verifyGuide,
  getMyProfile,
  updateMyProfile,
  updateUser,
  changeUserStatus,
  changeUserRole,
  softDeleteUser,
  hardDeleteUser,
};
