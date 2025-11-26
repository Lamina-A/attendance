#!/usr/bin/env node
import hardhat from "hardhat";
import { expect } from "chai";

async function runTests() {
  console.log("Starting Attendance Contract Tests...\n");

  try {
    // Ensure ethers is available
    const ethers = hardhat.ethers;
    if (!ethers) {
      console.log("ethers not available on hardhat object, trying direct import");
      throw new Error("ethers not available");
    }

    // Get signers
    const [owner, student1, student2, student3, student4, nonAdmin] = await ethers.getSigners();
    console.log("✓ Got signers");

    // Deploy contract
    const AttendanceFactory = await ethers.getContractFactory("Attendance");
    const attendance = await AttendanceFactory.deploy();
    console.log("✓ Contract deployed at:", attendance.address);

    // Test 1: Deployment
    let admin = await attendance.admin();
    expect(admin).to.equal(owner.address);
    console.log("✓ Admin correctly set");

    let isActive = await attendance.isSystemActive();
    expect(isActive).to.be.true;
    console.log("✓ System is active on deployment");

    // Test 2: Registration
    await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
    console.log("✓ Student 1 registered");

    await attendance.registerUser(student2.address, "2021/002", "Bob Jones");
    console.log("✓ Student 2 registered");

    // Test 3: Verify registration
    let info = await attendance.getStudentByAddress(student1.address);
    expect(info.matricNumber).to.equal("2021/001");
    expect(info.name).to.equal("Alice Smith");
    expect(info.isRegistered).to.be.true;
    console.log("✓ Student information retrieved correctly");

    // Test 4: Reject duplicate
    try {
      await attendance.registerUser(student1.address, "2021/003", "Duplicate");
      throw new Error("Should have rejected duplicate");
    } catch (err) {
      if (err.message.includes("User already registered")) {
        console.log("✓ Duplicate registration rejected");
      } else {
        throw err;
      }
    }

    // Test 5: Mark attendance
    await attendance.connect(student1).markAttendance();
    console.log("✓ Attendance marked for student 1");

    // Test 6: Verify attendance
    const today = Math.floor(Date.now() / 86400000);
    const record = await attendance.attendanceRecords(student1.address, today);
    expect(record.isPresent).to.be.true;
    console.log("✓ Attendance verified");

    // Test 7: Reject double marking
    try {
      await attendance.connect(student1).markAttendance();
      throw new Error("Should have rejected double marking");
    } catch (err) {
      if (err.message.includes("Attendance already marked for today")) {
        console.log("✓ Double marking rejected");
      } else {
        throw err;
      }
    }

    // Test 8: Attendance count
    let count = await attendance.getAttendanceCount(student1.address);
    expect(count).to.equal(1);
    console.log("✓ Attendance count correct:", count.toString());

    // Test 9: Unregistered student marking
    try {
      await attendance.connect(nonAdmin).markAttendance();
      throw new Error("Should have rejected unregistered student");
    } catch (err) {
      if (err.message.includes("Student not registered")) {
        console.log("✓ Unregistered student marking rejected");
      } else {
        throw err;
      }
    }

    // Test 10: Admin toggle
    let activeBefore = await attendance.isSystemActive();
    await attendance.toggleSystem();
    let activeAfter = await attendance.isSystemActive();
    expect(activeAfter).to.not.equal(activeBefore);
    console.log("✓ System toggle works");

    // Test 11: Prevent marking when inactive
    try {
      await attendance.connect(student2).markAttendance();
      throw new Error("Should have rejected marking when system inactive");
    } catch (err) {
      if (err.message.includes("Attendance system is not active")) {
        console.log("✓ Attendance blocked when system inactive");
      } else {
        throw err;
      }
    }

    // Reactivate system
    await attendance.toggleSystem();

    // Test 12: Get registered users
    const users = await attendance.getRegisteredUsers();
    expect(users.length).to.be.greaterThanOrEqual(2);
    expect(users).to.include(student1.address);
    expect(users).to.include(student2.address);
    console.log("✓ Registered users list correct, count:", users.length);

    // Test 13: Get by matric number
    const address = await attendance.getStudentAddressByMatric("2021/001");
    expect(address).to.equal(student1.address);
    console.log("✓ Get address by matric number works");

    // Test 14: Verify attendance check
    let isPresent = await attendance.verifyAttendance(student1.address, today);
    expect(isPresent).to.be.true;
    
    let isFuturePresent = await attendance.verifyAttendance(student1.address, today + 1);
    expect(isFuturePresent).to.be.false;
    console.log("✓ Attendance verification works");

    // Test 15: Non-admin rejection
    try {
      await attendance.connect(nonAdmin).registerUser(nonAdmin.address, "2021/999", "Hacker");
      throw new Error("Should have rejected non-admin");
    } catch (err) {
      if (err.message.includes("Only admin can call this function")) {
        console.log("✓ Non-admin registration rejected");
      } else {
        throw err;
      }
    }

    console.log("\n✅ ALL TESTS PASSED!\n");
    console.log("Summary:");
    console.log("- 15 test cases executed");
    console.log("- Contract deployed successfully");
    console.log("- All core functions working correctly");
    console.log("- All access controls working");
    console.log("- All edge cases handled");

  } catch (error) {
    console.error("\n❌ TEST FAILED:");
    console.error(error.message);
    process.exit(1);
  }
}

runTests().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
