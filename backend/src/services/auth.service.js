import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import userRepository from "../repositories/user.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { hashToken } from "../utils/hashToken.js";

const issueTokens = async (userId) => {
    const user = await userRepository.findById(userId);
    if (!user) throw new ApiError(401, "Invalid refresh token");

    return { accessToken: user.generateAccessToken(), refreshToken: user.generateRefreshToken() };
};

const startSession = async (userId) => {
    const tokens = await issueTokens(userId);
    await userRepository.addRefreshHash(userId, hashToken(tokens.refreshToken));
    return tokens;
};

const register = async ({ name, email, password, phone }) => {
    const existing = await userRepository.findByEmail(email);
    if (existing) throw new ApiError(409, "User with this email already exists");

    const created = await userRepository.create({ name, email, password, phone });
    const { accessToken, refreshToken } = await startSession(created._id);
    const safeUser = await userRepository.findByIdSafe(created._id);

    return { user: safeUser, accessToken, refreshToken };
};

// Compared against when the email is unknown, so both failures take the same time.
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 12);

const login = async (email, password) => {
    const user = await userRepository.findByEmailWithPassword(email);
    const isValid = user ? await user.comparePassword(password) : await bcrypt.compare(password, DUMMY_HASH);
    // One message for both cases, so login does not reveal which emails are registered.
    if (!user || !isValid) throw new ApiError(401, "Invalid email or password");

    const { accessToken, refreshToken } = await startSession(user._id);
    const safeUser = await userRepository.findByIdSafe(user._id);

    return { user: safeUser, accessToken, refreshToken };
};

// Signs out this device only.
const logout = async (userId, refreshToken) => {
    if (refreshToken) await userRepository.removeRefreshHash(userId, hashToken(refreshToken));
};

const refreshAccessToken = async (incomingRefreshToken) => {
    if (!incomingRefreshToken) throw new ApiError(401, "Refresh token missing");

    let decoded;
    try {
        decoded = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    const tokens = await issueTokens(decoded._id);
    const { modifiedCount } = await userRepository.rotateRefreshHash(
        decoded._id, hashToken(incomingRefreshToken), hashToken(tokens.refreshToken)
    );
    if (!modifiedCount) throw new ApiError(401, "Refresh token expired or already used");

    return tokens;
};

const getMe = async (userId) => userRepository.findByIdSafe(userId);

const updateProfile = async (userId, { name, phone, address, email, currentPassword }) => {
    const changes = Object.fromEntries(Object.entries({ name, phone, address }).filter(([, v]) => v !== undefined));

    const user = await userRepository.findById(userId);
    if (email && email !== user.email) {
        // Changing the sign-in email needs the password, so an open session alone cannot take the account.
        const withPassword = await userRepository.findByEmailWithPassword(user.email);
        if (!currentPassword || !(await withPassword.comparePassword(currentPassword))) {
            // 400, not 401: a 401 would send the frontend into a token refresh
            throw new ApiError(400, "Enter your current password to change your email");
        }
        if (await userRepository.findByEmail(email)) throw new ApiError(409, "That email is already in use");
        changes.email = email;
    }

    return userRepository.updateProfile(userId, changes);
};

export default { register, login, logout, refreshAccessToken, getMe, updateProfile };