import { expect, test } from "bun:test";
import {
	detectAnchors,
	tokens,
} from "../../examples/three-character/src/humanoid-anchors";

test("bone names split into words across naming styles", () => {
	expect(tokens("mixamorigRightHandThumb1")).toEqual([
		"right",
		"hand",
		"thumb",
		"1",
	]);
	expect(tokens("mixamorig:Spine2")).toEqual(["spine", "2"]);
	expect(tokens("J_Bip_C_UpperChest")).toEqual([
		"j",
		"bip",
		"c",
		"upper",
		"chest",
	]);
	expect(tokens("hand.R")).toEqual(["hand", "r"]);
	expect(tokens("RHand")).toEqual(["r", "hand"]);
	expect(tokens("spine_03")).toEqual(["spine", "03"]);
});

test("Mixamo-style skeletons resolve every anchor and skip fingers and end bones", () => {
	const names = [
		"Hips",
		"Spine",
		"Spine1",
		"Spine2",
		"Neck",
		"Head",
		"HeadTop_End",
		"LeftShoulder",
		"LeftArm",
		"LeftForeArm",
		"LeftHand",
		"LeftHandThumb1",
		"LeftHandIndex1",
		"RightShoulder",
		"RightArm",
		"RightForeArm",
		"RightHand",
		"RightHandMiddle1",
		"LeftUpLeg",
		"LeftLeg",
		"LeftFoot",
		"LeftToeBase",
		"LeftToe_End",
		"RightUpLeg",
		"RightLeg",
		"RightFoot",
		"RightToeBase",
	];
	const plain = {
		"Right hand": "RightHand",
		"Left hand": "LeftHand",
		Head: "Head",
		Chest: "Spine2",
		Hips: "Hips",
		"Right foot": "RightFoot",
		"Left foot": "LeftFoot",
	};
	expect(detectAnchors(names)).toEqual(plain);
	expect(detectAnchors(names.map((name) => `mixamorig${name}`))).toEqual(
		Object.fromEntries(
			Object.entries(plain).map(([anchor, name]) => [
				anchor,
				`mixamorig${name}`,
			]),
		),
	);
});

test("letter-coded sides and an explicit chest bone are recognised", () => {
	expect(
		detectAnchors([
			"J_Bip_C_Hips",
			"J_Bip_C_Spine",
			"J_Bip_C_Chest",
			"J_Bip_C_UpperChest",
			"J_Bip_C_Neck",
			"J_Bip_C_Head",
			"J_Bip_L_UpperArm",
			"J_Bip_L_Hand",
			"J_Bip_L_Index1",
			"J_Bip_R_Hand",
			"J_Bip_L_Foot",
			"J_Bip_L_ToeBase",
			"J_Bip_R_Foot",
		]),
	).toEqual({
		"Right hand": "J_Bip_R_Hand",
		"Left hand": "J_Bip_L_Hand",
		Head: "J_Bip_C_Head",
		Chest: "J_Bip_C_UpperChest",
		Hips: "J_Bip_C_Hips",
		"Right foot": "J_Bip_R_Foot",
		"Left foot": "J_Bip_L_Foot",
	});
});

test("suffix sides, a pelvis root and IK helpers are handled", () => {
	expect(
		detectAnchors([
			"root",
			"pelvis",
			"spine_01",
			"spine_02",
			"spine_03",
			"neck_01",
			"head",
			"upperarm_l",
			"lowerarm_l",
			"hand_l",
			"thumb_01_l",
			"hand_r",
			"thigh_l",
			"calf_l",
			"foot_l",
			"ball_l",
			"foot_r",
			"ik_hand_root",
			"ik_hand_l",
			"ik_foot_r",
			"hand.R",
		]),
	).toEqual({
		"Right hand": "hand_r",
		"Left hand": "hand_l",
		Head: "head",
		Chest: "spine_03",
		Hips: "pelvis",
		"Right foot": "foot_r",
		"Left foot": "foot_l",
	});
});

test("unrecognised skeletons yield no anchors", () => {
	expect(detectAnchors(["Bone", "Bone.001", "Tail", "Wing_L"])).toEqual({});
	expect(detectAnchors(["Head", "Jaw"])).toEqual({ Head: "Head" });
});
