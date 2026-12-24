import { createUnderRideAmr } from "./equipment/UnderRideAmr.js";
import { createPalletTruckAgv } from "./equipment/PalletTruckAgv.js";
import { createLiftAgv } from "./equipment/LiftAgv.js";
import { createHeavyDutyAgv } from "./equipment/HeavyDutyAgv.js";
import { createSingleMastStacker } from "./equipment/SingleMastStacker.js";
import { createToteRobot } from "./equipment/ToteRobot.js";
import { createBeltConveyor } from "./equipment/BeltConveyor.js";
import { createUnderRideAgv } from "./equipment/UnderRideAgv.js";
import { createFourWayShuttle } from "./equipment/FourWayShuttle.js";
import { createGoodsLift } from "./equipment/GoodsLift.js";
import { createPalletShuttle } from "./equipment/PalletShuttle.js";
import { createReciprocatingLift } from "./equipment/ReciprocatingLift.js";
import { createRailGuidedVehicle } from "./equipment/RailGuidedVehicle.js";

import { createRollerAgv } from "./equipment/RollerAgv.js";

import { createStackerAgv, createHaitianStackerAgv } from "./equipment/StackerAgv.js";

import { createReachAgv } from "./equipment/ReachAgv.js";

import { createHeliForklift } from "./equipment/HeliForklift.js";

import { createUnderRideForkAgv } from "./equipment/UnderRideForkAgv.js";

import { createAgvRollerDock } from "./equipment/AgvRollerDock.js";

export const referenceEquipment = [
  ["agv-roller-dock", "AGV 升降接驳机（牙叉式辊道）", createAgvRollerDock, "conveyors"],
  ["heli-forklift", "平衡重式叉车", createHeliForklift, "vehicles"],
  ["reach-agv", "前移式无人叉车", createReachAgv, "vehicles"],
  ["haitian-stacker-agv", "海天堆高式无人叉车", createHaitianStackerAgv, "vehicles"],
  ["stacker-agv", "堆高式无人叉车", createStackerAgv, "vehicles"],
  ["pallet-truck-agv", "搬运式无人叉车", createPalletTruckAgv, "vehicles"],
  ["roller-agv", "双层辊筒式 AGV", createRollerAgv, "vehicles"],
  ["single-mast", "单立柱堆垛机", createSingleMastStacker, "stacking"],
  ["goods-lift", "提升机（带护栏）", createGoodsLift, "stacking"],
  ["reciprocating-lift", "往复提升机", createReciprocatingLift, "stacking"],
  ["under-ride-agv", "潜伏式 AGV", createUnderRideAgv, "vehicles"],
  ["lift-agv", "顶升式 AGV", createLiftAgv, "vehicles"],
  ["heavy-agv", "25 吨重载 AGV", createHeavyDutyAgv, "vehicles"],
  ["under-ride-fork-agv", "潜伏叉取 AGV", createUnderRideForkAgv, "vehicles"],
  ["under-ride-amr", "潜伏式 AMR", createUnderRideAmr, "vehicles"],
  ["pallet-shuttle", "两向穿梭车", createPalletShuttle, "shuttles"],
  ["four-way-shuttle", "四向穿梭车", createFourWayShuttle, "shuttles"],
  ["rgv", "轨道导引车 RGV", createRailGuidedVehicle, "shuttles"],
  ["belt-conveyor", "皮带输送线", createBeltConveyor, "conveyors"],
  ["tote-robot", "料箱机器人", createToteRobot, "robots"],
].map(([id, label, create, category]) => ({
  id,
  label,
  create,
  category,
  ...(id === "roller-agv" ? { triangleLimit: 6000, meshLimit: 18, drawLimit: 18 } : {}),
  ...(id === "agv-roller-dock" ? { triangleLimit: 5600, meshLimit: 16, drawLimit: 16 } : {}),
  ...(id === "heli-forklift" ? { triangleLimit: 9000, meshLimit: 25, drawLimit: 25 } : {}),
  ...(id === "haitian-stacker-agv" ? { triangleLimit: 4500, meshLimit: 19, drawLimit: 19 } : {}),
  ...(id === "stacker-agv" ? { triangleLimit: 3600, meshLimit: 20, drawLimit: 20 } : {}),
  ...(id === "reach-agv" ? { triangleLimit: 8500, meshLimit: 21, drawLimit: 21 } : {}),
  ...(id === "rgv" ? { triangleLimit: 4500, meshLimit: 18, drawLimit: 18 } : {}),
  ...(id === "under-ride-fork-agv" ? { triangleLimit: 7500, meshLimit: 17, drawLimit: 17 } : {}),
  ...(id === "under-ride-amr" ? { triangleLimit: 16000, meshLimit: 24, drawLimit: 24 } : {}),
  ...(id === "pallet-truck-agv" ? { triangleLimit: 12000, meshLimit: 24, drawLimit: 24 } : {}),
  ...(id === "pallet-shuttle" ? { triangleLimit: 8000, meshLimit: 18, drawLimit: 18 } : {}),
  ...(id === "tote-robot" ? { triangleLimit: 15000, meshLimit: 20, drawLimit: 20 } : {}),
  ...(id === "four-way-shuttle" ? { triangleLimit: 10000, meshLimit: 20, drawLimit: 20 } : {}),
  ...(id === "lift-agv" ? { triangleLimit: 12000, meshLimit: 20, drawLimit: 20 } : {}),
  ...(id === "heavy-agv" ? { triangleLimit: 9000, meshLimit: 20, drawLimit: 20 } : {}),
  ...(id === "under-ride-agv" ? { triangleLimit: 12000, meshLimit: 32, drawLimit: 32 } : {}),
}));
