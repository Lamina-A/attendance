const hre = require("hardhat");

async function main() {
  console.log("Deploying Attendance contract...");

  // Deploy the contract
  const AttendanceFactory = await hre.ethers.getContractFactory("Attendance");
  const attendance = await AttendanceFactory.deploy();
  await attendance.deployed();

  console.log("Attendance contract deployed to:", attendance.address);
  console.log("Admin address:", await attendance.admin());

  // Verify the contract on Etherscan if not on a local network
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("Waiting for contract deployments to be confirmed...");
    await attendance.deployTransaction.wait(5);

    console.log("Verifying contract on Etherscan...");
    try {
      await hre.run("verify:verify", {
        address: attendance.address,
        constructorArguments: [],
      });
    } catch (error) {
      console.log("Error verifying contract:", error);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });