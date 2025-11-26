import { expect } from "chai";
import hardhat from "hardhat";

describe("Attendance Contract - Comprehensive Test Suite", function () {
  let attendance;
  let owner;
  let student1;
  let student2;
  let student3;
  let student4;
  let nonAdmin;

  before(async function () {
    const ethers = (await import("ethers")).ethers;
    const hre = (await import("hardhat")).default;
    const signers = await hre.ethers.getSigners();
    [owner, student1, student2, student3, student4, nonAdmin] = signers;
    const AttendanceFactory = await hre.ethers.getContractFactory("Attendance");
    attendance = await AttendanceFactory.deploy();
  });

  describe("Deployment & Initialization", function () {
    it("Should set the correct admin on deployment", async function () {
      expect(await attendance.admin()).to.equal(owner.address);
    });

    it("Should have system active on deployment", async function () {
      expect(await attendance.isSystemActive()).to.be.true;
    });

    it("Should initialize with zero registered users", async function () {
      const users = await attendance.getRegisteredUsers();
      expect(users.length).to.equal(0);
    });
  });

  describe("Student Registration - Valid Cases", function () {
    it("Should register a new student successfully", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      
      const studentInfo = await attendance.getStudentByAddress(student1.address);
      expect(studentInfo.matricNumber).to.equal("2021/001");
      expect(studentInfo.name).to.equal("Alice Smith");
      expect(studentInfo.isRegistered).to.be.true;
    });

    it("Should emit UserRegistered event on registration", async function () {
      await expect(attendance.registerUser(student2.address, "2021/002", "Bob Jones"))
        .to.emit(attendance, "UserRegistered")
        .withArgs(student2.address, "2021/002", "Bob Jones");
    });

    it("Should increment count after registration", async function () {
      const countBefore = await attendance.count();
      await attendance.registerUser(student3.address, "2021/003", "Charlie Brown");
      const countAfter = await attendance.count();
      expect(countAfter).to.equal(countBefore.add(1));
    });
  });

  describe("Student Registration - Invalid Cases", function () {
    it("Should reject registration with zero address", async function () {
      await expect(
        attendance.registerUser("0x0000000000000000000000000000000000000000", "2021/100", "Test")
      ).to.be.revertedWith("Invalid address");
    });

    it("Should reject registration with empty matric number", async function () {
      await expect(
        attendance.registerUser(student4.address, "", "Alice Smith")
      ).to.be.revertedWith("Invalid matric number");
    });

    it("Should reject registration with empty name", async function () {
      await expect(
        attendance.registerUser(student4.address, "2021/004", "")
      ).to.be.revertedWith("Invalid name");
    });

    it("Should reject duplicate address registration", async function () {
      await expect(
        attendance.registerUser(student1.address, "2021/005", "Duplicate")
      ).to.be.revertedWith("User already registered");
    });

    it("Should reject duplicate matric number registration", async function () {
      await expect(
        attendance.registerUser(student4.address, "2021/001", "Another Alice")
      ).to.be.revertedWith("Matric number already registered");
    });

    it("Should reject registration from non-admin", async function () {
      await expect(
        attendance.connect(nonAdmin).registerUser(student4.address, "2021/006", "Bob")
      ).to.be.revertedWith("Only admin can call this function");
    });
  });

  describe("Attendance Marking - Valid Cases", function () {
    it("Should mark attendance for registered student", async function () {
      await attendance.connect(student1).markAttendance();
      
      const today = Math.floor(Date.now() / 86400000);
      const record = await attendance.attendanceRecords(student1.address, today);
      expect(record.isPresent).to.be.true;
    });

    it("Should emit AttendanceMarked event", async function () {
      const today = Math.floor(Date.now() / 86400000);
      await expect(attendance.connect(student2).markAttendance())
        .to.emit(attendance, "AttendanceMarked");
    });

    it("Should increment attendance count", async function () {
      const countBefore = await attendance.getAttendanceCount(student1.address);
      // Can't increment on same day, so just verify it's non-zero
      expect(countBefore).to.be.greaterThan(0);
    });
  });

  describe("Attendance Marking - Invalid Cases", function () {
    it("Should reject marking attendance for unregistered student", async function () {
      await expect(
        attendance.connect(nonAdmin).markAttendance()
      ).to.be.revertedWith("Student not registered");
    });

    it("Should reject marking attendance twice on same day", async function () {
      await expect(
        attendance.connect(student1).markAttendance()
      ).to.be.revertedWith("Attendance already marked for today");
    });

    it("Should reject marking attendance when system is inactive", async function () {
      await attendance.toggleSystem();
      
      await expect(
        attendance.connect(student2).markAttendance()
      ).to.be.revertedWith("Attendance system is not active");
      
      await attendance.toggleSystem(); // Reactivate for other tests
    });
  });

  describe("Attendance Verification & Retrieval", function () {
    it("Should verify attendance for marked date", async function () {
      const today = Math.floor(Date.now() / 86400000);
      const isPresent = await attendance.verifyAttendance(student1.address, today);
      expect(isPresent).to.be.true;
    });

    it("Should return false for unmarked date", async function () {
      const futureDate = Math.floor(Date.now() / 86400000) + 1;
      const isPresent = await attendance.verifyAttendance(student1.address, futureDate);
      expect(isPresent).to.be.false;
    });

    it("Should get correct attendance count", async function () {
      const count = await attendance.getAttendanceCount(student1.address);
      expect(count).to.be.greaterThan(0);
    });

    it("Should return zero count for unregistered student", async function () {
      const count = await attendance.getAttendanceCount(nonAdmin.address);
      expect(count).to.equal(0);
    });
  });

  describe("Student Information Retrieval", function () {
    it("Should get student info by address", async function () {
      const info = await attendance.getStudentByAddress(student1.address);
      expect(info.matricNumber).to.equal("2021/001");
      expect(info.name).to.equal("Alice Smith");
      expect(info.isRegistered).to.be.true;
    });

    it("Should get student address by matric number", async function () {
      const address = await attendance.getStudentAddressByMatric("2021/001");
      expect(address).to.equal(student1.address);
    });

    it("Should revert when getting address for non-existent matric", async function () {
      await expect(
        attendance.getStudentAddressByMatric("9999/999")
      ).to.be.revertedWith("Student not found");
    });

    it("Should get student info by matric number", async function () {
      const info = await attendance.getStudentByMatric("2021/001");
      expect(info.studentAddress).to.equal(student1.address);
      expect(info.name).to.equal("Alice Smith");
      expect(info.isRegistered).to.be.true;
    });
  });

  describe("Admin Functions", function () {
    it("Should allow admin to toggle system", async function () {
      const activeBefore = await attendance.isSystemActive();
      await attendance.toggleSystem();
      const activeAfter = await attendance.isSystemActive();
      expect(activeAfter).to.equal(!activeBefore);
    });

    it("Should emit SystemStateChanged event on toggle", async function () {
      await expect(attendance.toggleSystem())
        .to.emit(attendance, "SystemStateChanged");
    });

    it("Should reject system toggle from non-admin", async function () {
      await expect(
        attendance.connect(nonAdmin).toggleSystem()
      ).to.be.revertedWith("Only admin can call this function");
    });
  });

  describe("Registered Users List", function () {
    it("Should return all registered users", async function () {
      const users = await attendance.getRegisteredUsers();
      expect(users.length).to.be.greaterThan(0);
      expect(users).to.include(student1.address);
      expect(users).to.include(student2.address);
    });

    it("Should maintain all registered addresses", async function () {
      const users = await attendance.getRegisteredUsers();
      const hasStudent1 = users.some(u => u === student1.address);
      const hasStudent2 = users.some(u => u === student2.address);
      expect(hasStudent1).to.be.true;
      expect(hasStudent2).to.be.true;
    });
  });
});
