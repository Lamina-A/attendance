import hre from "hardhat";

async function main() {
  console.log("Deploying Attendance contract...");

  try {
    // Deploy the contract
    const AttendanceFactory = await hre.ethers.getContractFactory("Attendance");
    const attendance = await AttendanceFactory.deploy();
    await attendance.waitForDeployment();

    const address = await attendance.getAddress();
    console.log("✓ Attendance contract deployed to:", address);
    
    const admin = await attendance.admin();
    console.log("✓ Admin address:", admin);
    
    const isActive = await attendance.isSystemActive();
    console.log("✓ System active:", isActive);

    console.log("\n✅ Deployment successful!");
    return address;
  } catch (error) {
    console.error("❌ Deployment failed:");
    console.error(error.message);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
