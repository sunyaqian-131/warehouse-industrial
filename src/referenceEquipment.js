import { createHeavyDutyAgv } from "./equipment/HeavyDutyAgv.js";
import { createCarrierAgv } from "./equipment/CarrierAgv.js";
import { createForkliftAgv } from "./equipment/ForkliftAgv.js";
import { createSingleMastStacker } from "./equipment/SingleMastStacker.js";
import { createLiftAgv } from "./equipment/LiftAgv.js";
import { createToteStacker } from "./equipment/ToteStacker.js";
import { createToteRobot } from "./equipment/ToteRobot.js";
import { createRobotPalletizer } from "./equipment/RobotPalletizer.js";
import { createBeltConveyor } from "./equipment/BeltConveyor.js";
import { createTuggerAgv } from "./equipment/TuggerAgv.js";
import { createUnderRideAgv } from "./equipment/UnderRideAgv.js";
import { createUnderRideAmr } from "./equipment/UnderRideAmr.js";
import { createFourWayShuttle } from "./equipment/FourWayShuttle.js";
import { createGoodsLift } from "./equipment/GoodsLift.js";
import { createPalletShuttle } from "./equipment/PalletShuttle.js";
import { createReciprocatingLift } from "./equipment/ReciprocatingLift.js";
import { createRailGuidedVehicle } from "./equipment/RailGuidedVehicle.js";

export const referenceEquipment = [
  ["single-mast", "单立柱堆垛机", createSingleMastStacker, "stacking"],
  ["tote-stacker", "料箱堆垛机", createToteStacker, "stacking"],
  ["goods-lift", "提升机（带护栏）", createGoodsLift, "stacking"],
  ["reciprocating-lift", "往复提升机", createReciprocatingLift, "stacking"],
  ["under-ride-agv", "潜伏式 AGV", createUnderRideAgv, "vehicles"],
  ["lift-agv", "顶升式 AGV", createLiftAgv, "vehicles"],
  ["heavy-agv", "25 吨重载 AGV", createHeavyDutyAgv, "vehicles"],
  ["carrier-agv", "背负式 AGV", createCarrierAgv, "vehicles"],
  ["forklift-agv", "叉车式 AGV", createForkliftAgv, "vehicles"],
  ["tugger-agv", "牵引式 AGV", createTuggerAgv, "vehicles"],
  ["under-ride-amr", "潜伏式 AMR", createUnderRideAmr, "vehicles"],
  ["four-way-shuttle", "四向穿梭车", createFourWayShuttle, "shuttles"],
  ["pallet-shuttle", "托盘穿梭车", createPalletShuttle, "shuttles"],
  ["rgv", "轨道导引车 RGV", createRailGuidedVehicle, "shuttles"],
  ["belt-conveyor", "皮带输送线", createBeltConveyor, "conveyors"],
  ["tote-robot", "料箱机器人", createToteRobot, "robots"],
  ["robot-palletizer", "机器人码垛机", createRobotPalletizer, "robots"],
].map(([id, label, create, category]) => ({ id, label, create, category,
  // Named AGV assemblies remain separate for later dimensional refinement.
  ...(['under-ride-agv','lift-agv','heavy-agv','carrier-agv','forklift-agv','tugger-agv','under-ride-amr'].includes(id)
    ? {triangleLimit:id==='under-ride-agv'?32000:3600,meshLimit:32,drawLimit:32} : {}),
}));
