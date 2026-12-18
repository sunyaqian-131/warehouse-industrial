import {createUnderRideAmr} from './equipment/UnderRideAmr.js';
import { createPalletTruckAgv } from './equipment/PalletTruckAgv.js';
import { createLiftAgv } from './equipment/LiftAgv.js';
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

export const referenceEquipment = [
  ["single-mast", "单立柱堆垛机", createSingleMastStacker, "stacking"],
  ["goods-lift", "提升机（带护栏）", createGoodsLift, "stacking"],
  ["reciprocating-lift", "往复提升机", createReciprocatingLift, "stacking"],
  ["under-ride-agv", "潜伏式 AGV", createUnderRideAgv, "vehicles"],
  ["under-ride-amr", "潜伏式 AMR", createUnderRideAmr, "vehicles"],
  ["lift-agv", "顶升式 AGV", createLiftAgv, "vehicles"],
  ["pallet-truck-agv", "托盘搬运式无人叉车", createPalletTruckAgv, "vehicles"],
  ["heavy-agv", "25 吨重载 AGV", createHeavyDutyAgv, "vehicles"],
  ["four-way-shuttle", "四向穿梭车", createFourWayShuttle, "shuttles"],
  ["pallet-shuttle", "托盘穿梭车", createPalletShuttle, "shuttles"],
  ["rgv", "轨道导引车 RGV", createRailGuidedVehicle, "shuttles"],
  ["belt-conveyor", "皮带输送线", createBeltConveyor, "conveyors"],
  ["tote-robot", "料箱机器人", createToteRobot, "robots"],
].map(([id, label, create, category]) => ({ id, label, create, category,
  ...(id==='under-ride-amr'?{triangleLimit:16000,meshLimit:24,drawLimit:24}:{}),
  ...(id==='pallet-truck-agv'?{triangleLimit:12000,meshLimit:24,drawLimit:24}:{}),
  ...(id==='tote-robot'?{triangleLimit:15000,meshLimit:20,drawLimit:20}:{}),
  ...(id==='four-way-shuttle'?{triangleLimit:10000,meshLimit:20,drawLimit:20}:{}),
  ...(id==='lift-agv'?{triangleLimit:12000,meshLimit:20,drawLimit:20}:{}),
  ...(id==='heavy-agv'?{triangleLimit:9000,meshLimit:20,drawLimit:20}:{}),
  ...(id==='under-ride-agv'?{triangleLimit:12000,meshLimit:32,drawLimit:32}:{}),
}));
