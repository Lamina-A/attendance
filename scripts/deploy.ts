import hre from "hardhat";
const ethers = (hre as any).ethers;

async function main() {
  console.log("Deploying Attendance contract...");

  // Deploy the contract
  const AttendanceFactory = await ethers.getContractFactory("Attendance");
  const attendance = await AttendanceFactory.deploy();
  await attendance.deployed();

  console.log("Attendance contract deployed to:", attendance.address);
  console.log("Admin address:", await attendance.admin());
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });