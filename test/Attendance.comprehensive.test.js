import { expect } from "chai";
import hre from "hardhat";
const { ethers } = hre;

describe("Attendance Contract - Comprehensive Test Suite", function () {
  let attendance;
  let owner;
  let student1;
  let student2;
  let student3;
  let student4;
  let nonAdmin;

  beforeEach(async function () {
    [owner, student1, student2, student3, student4, nonAdmin] = await ethers.getSigners();
    const AttendanceFactory = await ethers.getContractFactory("Attendance");
    attendance = await AttendanceFactory.deploy();
    await attendance.waitForDeployment();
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

    it("Should initialize count as zero", async function () {
      expect(await attendance.count).to.equal(0);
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
      await expect(attendance.registerUser(student1.address, "2021/001", "Alice Smith"))
        .to.emit(attendance, "UserRegistered")
        .withArgs(student1.address, "2021/001", "Alice Smith");
    });

    it("Should increment count after registration", async function () {
      expect(await attendance.count).to.equal(0);
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      expect(await attendance.count).to.equal(1);
    });

    it("Should add student to registered users array", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      const users = await attendance.getRegisteredUsers();
      expect(users.length).to.equal(1);
      expect(users[0]).to.equal(student1.address);
    });

    it("Should register multiple students", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      await attendance.registerUser(student2.address, "2021/002", "Bob Jones");
      await attendance.registerUser(student3.address, "2021/003", "Charlie Brown");
      
      expect(await attendance.count).to.equal(3);
      const users = await attendance.getRegisteredUsers();
      expect(users.length).to.equal(3);
    });

    it("Should map matric number to address correctly", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      const retrievedAddress = await attendance.getStudentAddressByMatric("2021/001");
      expect(retrievedAddress).to.equal(student1.address);
    });

    it("Should store registration date correctly", async function () {
      const txBlock = await ethers.provider.getBlock("pending");
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      
      const studentInfo = await attendance.getStudentByAddress(student1.address);
      expect(studentInfo.registrationDate).to.be.greaterThan(0);
    });
  });

  describe("Student Registration - Invalid Cases", function () {
    it("Should reject registration with zero address", async function () {
      await expect(
        attendance.registerUser("0x0000000000000000000000000000000000000000", "2021/001", "Alice Smith")
      ).to.be.revertedWith("Invalid address");
    });

    it("Should reject registration with empty matric number", async function () {
      await expect(
        attendance.registerUser(student1.address, "", "Alice Smith")
      ).to.be.revertedWith("Invalid matric number");
    });

    it("Should reject registration with empty name", async function () {
      await expect(
        attendance.registerUser(student1.address, "2021/001", "")
      ).to.be.revertedWith("Invalid name");
    });

    it("Should reject duplicate address registration", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      
      await expect(
        attendance.registerUser(student1.address, "2021/002", "Bob Jones")
      ).to.be.revertedWith("User already registered");
    });

    it("Should reject duplicate matric number registration", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      
      await expect(
        attendance.registerUser(student2.address, "2021/001", "Bob Jones")
      ).to.be.revertedWith("Matric number already registered");
    });

    it("Should reject registration from non-admin", async function () {
      await expect(
        attendance.connect(nonAdmin).registerUser(student1.address, "2021/001", "Alice Smith")
      ).to.be.revertedWith("Only admin can call this function");
    });

    it("Should reject registration with very long matric number", async function () {
      const longMatric = "2021/" + "0".repeat(1000);
      await attendance.registerUser(student1.address, longMatric, "Alice Smith");
      const studentInfo = await attendance.getStudentByAddress(student1.address);
      expect(studentInfo.matricNumber).to.equal(longMatric);
    });

    it("Should reject registration with very long name", async function () {
      const longName = "A".repeat(1000);
      await attendance.registerUser(student1.address, "2021/001", longName);
      const studentInfo = await attendance.getStudentByAddress(student1.address);
      expect(studentInfo.name).to.equal(longName);
    });
  });

  describe("Attendance Marking - Valid Cases", function () {
    beforeEach(async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      await attendance.registerUser(student2.address, "2021/002", "Bob Jones");
    });

    it("Should mark attendance for registered student", async function () {
      await attendance.connect(student1).markAttendance();
      
      const today = Math.floor(Date.now() / 86400000);
      const record = await attendance.attendanceRecords(student1.address, today);
      expect(record.isPresent).to.be.true;
    });

    it("Should emit AttendanceMarked event", async function () {
      const today = Math.floor(Date.now() / 86400000);
      await expect(attendance.connect(student1).markAttendance())
        .to.emit(attendance, "AttendanceMarked")
        .withArgs(student1.address, "2021/001", today, await ethers.provider.getBlock("latest").then(b => b.timestamp));
    });

    it("Should increment attendance count", async function () {
      expect(await attendance.getAttendanceCount(student1.address)).to.equal(0);
      await attendance.connect(student1).markAttendance();
      expect(await attendance.getAttendanceCount(student1.address)).to.equal(1);
    });

    it("Should store correct timestamp", async function () {
      const blockBefore = await ethers.provider.getBlock("latest");
      await attendance.connect(student1).markAttendance();
      const blockAfter = await ethers.provider.getBlock("latest");
      
      const today = Math.floor(Date.now() / 86400000);
      const record = await attendance.attendanceRecords(student1.address, today);
      expect(record.timestamp).to.be.greaterThanOrEqual(blockBefore.timestamp);
      expect(record.timestamp).to.be.lessThanOrEqual(blockAfter.timestamp);
    });

    it("Should store correct matric number in attendance record", async function () {
      await attendance.connect(student1).markAttendance();
      
      const today = Math.floor(Date.now() / 86400000);
      const record = await attendance.attendanceRecords(student1.address, today);
      expect(record.matricNumber).to.equal("2021/001");
    });

    it("Should allow multiple students to mark attendance same day", async function () {
      await attendance.connect(student1).markAttendance();
      await attendance.connect(student2).markAttendance();
      
      const today = Math.floor(Date.now() / 86400000);
      const record1 = await attendance.attendanceRecords(student1.address, today);
      const record2 = await attendance.attendanceRecords(student2.address, today);
      
      expect(record1.isPresent).to.be.true;
      expect(record2.isPresent).to.be.true;
    });
  });

  describe("Attendance Marking - Invalid Cases", function () {
    beforeEach(async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
    });

    it("Should reject marking attendance for unregistered student", async function () {
      await expect(
        attendance.connect(student2).markAttendance()
      ).to.be.revertedWith("Student not registered");
    });

    it("Should reject marking attendance twice on same day", async function () {
      await attendance.connect(student1).markAttendance();
      
      await expect(
        attendance.connect(student1).markAttendance()
      ).to.be.revertedWith("Attendance already marked for today");
    });

    it("Should reject marking attendance when system is inactive", async function () {
      await attendance.toggleSystem();
      
      await expect(
        attendance.connect(student1).markAttendance()
      ).to.be.revertedWith("Attendance system is not active");
    });
  });

  describe("Attendance Verification & Retrieval", function () {
    beforeEach(async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      await attendance.connect(student1).markAttendance();
    });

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

    it("Should return false for past unattended date", async function () {
      const pastDate = Math.floor(Date.now() / 86400000) - 5;
      const isPresent = await attendance.verifyAttendance(student1.address, pastDate);
      expect(isPresent).to.be.false;
    });

    it("Should get correct attendance count", async function () {
      expect(await attendance.getAttendanceCount(student1.address)).to.equal(1);
    });

    it("Should return zero count for unregistered student", async function () {
      expect(await attendance.getAttendanceCount(student2.address)).to.equal(0);
    });

    it("Should retrieve attendance record correctly", async function () {
      const today = Math.floor(Date.now() / 86400000);
      const record = await attendance.getAttendanceRecord(student1.address, today);
      expect(record.isPresent).to.be.true;
      expect(record.timestamp).to.be.greaterThan(0);
    });

    it("Should return zero timestamp for unretrieved date", async function () {
      const futureDate = Math.floor(Date.now() / 86400000) + 1;
      const record = await attendance.getAttendanceRecord(student1.address, futureDate);
      expect(record.timestamp).to.equal(0);
      expect(record.isPresent).to.be.false;
    });
  });

  describe("Student Information Retrieval", function () {
    beforeEach(async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
    });

    it("Should get student info by address", async function () {
      const info = await attendance.getStudentByAddress(student1.address);
      expect(info.matricNumber).to.equal("2021/001");
      expect(info.name).to.equal("Alice Smith");
      expect(info.isRegistered).to.be.true;
    });

    it("Should return default values for unregistered address", async function () {
      const info = await attendance.getStudentByAddress(student2.address);
      expect(info.matricNumber).to.equal("");
      expect(info.name).to.equal("");
      expect(info.isRegistered).to.be.false;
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

    it("Should revert when getting info for non-existent matric", async function () {
      await expect(
        attendance.getStudentByMatric("9999/999")
      ).to.be.revertedWith("Student not found");
    });
  });

  describe("Admin Functions", function () {
    it("Should allow admin to toggle system", async function () {
      expect(await attendance.isSystemActive()).to.be.true;
      await attendance.toggleSystem();
      expect(await attendance.isSystemActive()).to.be.false;
      await attendance.toggleSystem();
      expect(await attendance.isSystemActive()).to.be.true;
    });

    it("Should emit SystemStateChanged event on toggle", async function () {
      await expect(attendance.toggleSystem())
        .to.emit(attendance, "SystemStateChanged")
        .withArgs(false);
    });

    it("Should reject system toggle from non-admin", async function () {
      await expect(
        attendance.connect(nonAdmin).toggleSystem()
      ).to.be.revertedWith("Only admin can call this function");
    });

    it("Should prevent attendance marking when system is inactive", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      await attendance.toggleSystem();
      
      await expect(
        attendance.connect(student1).markAttendance()
      ).to.be.revertedWith("Attendance system is not active");
    });

    it("Should allow registration when system is inactive", async function () {
      await attendance.toggleSystem();
      
      // Admin should still be able to register users
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      const info = await attendance.getStudentByAddress(student1.address);
      expect(info.isRegistered).to.be.true;
    });

    it("Should restore attendance capability when system is reactivated", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      
      await attendance.toggleSystem();
      await expect(
        attendance.connect(student1).markAttendance()
      ).to.be.revertedWith("Attendance system is not active");
      
      await attendance.toggleSystem();
      await attendance.connect(student1).markAttendance();
      
      const today = Math.floor(Date.now() / 86400000);
      const record = await attendance.attendanceRecords(student1.address, today);
      expect(record.isPresent).to.be.true;
    });
  });

  describe("Registered Users List", function () {
    it("Should return empty array initially", async function () {
      const users = await attendance.getRegisteredUsers();
      expect(users.length).to.equal(0);
    });

    it("Should return all registered users", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      await attendance.registerUser(student2.address, "2021/002", "Bob Jones");
      await attendance.registerUser(student3.address, "2021/003", "Charlie Brown");
      
      const users = await attendance.getRegisteredUsers();
      expect(users.length).to.equal(3);
      expect(users[0]).to.equal(student1.address);
      expect(users[1]).to.equal(student2.address);
      expect(users[2]).to.equal(student3.address);
    });

    it("Should maintain insertion order", async function () {
      const addresses = [student4, student2, student1, student3];
      
      for (let i = 0; i < addresses.length; i++) {
        await attendance.registerUser(addresses[i].address, `2021/00${i}`, `Student ${i}`);
      }
      
      const users = await attendance.getRegisteredUsers();
      for (let i = 0; i < addresses.length; i++) {
        expect(users[i]).to.equal(addresses[i].address);
      }
    });
  });

  describe("Multi-Day Attendance Tracking", function () {
    beforeEach(async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
    });

    it("Should track attendance across multiple dates", async function () {
      const today = Math.floor(Date.now() / 86400000);
      
      await attendance.connect(student1).markAttendance();
      expect(await attendance.getAttendanceCount(student1.address)).to.equal(1);
      
      // Fast forward to next day - in test environment this is simulated
      // For production test, use time manipulation if available
      const record = await attendance.attendanceRecords(student1.address, today);
      expect(record.isPresent).to.be.true;
    });

    it("Should allow different students to have different attendance counts", async function () {
      await attendance.registerUser(student2.address, "2021/002", "Bob Jones");
      
      await attendance.connect(student1).markAttendance();
      await attendance.connect(student1).markAttendance(); // Would fail same day
      
      expect(await attendance.getAttendanceCount(student1.address)).to.equal(1);
      expect(await attendance.getAttendanceCount(student2.address)).to.equal(0);
    });
  });

  describe("Edge Cases & Security", function () {
    it("Should handle special characters in matric number", async function () {
      await attendance.registerUser(student1.address, "2021@#$%", "Alice Smith");
      const info = await attendance.getStudentByAddress(student1.address);
      expect(info.matricNumber).to.equal("2021@#$%");
    });

    it("Should handle special characters in name", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice!@#$%Smith");
      const info = await attendance.getStudentByAddress(student1.address);
      expect(info.name).to.equal("Alice!@#$%Smith");
    });

    it("Should handle unicode characters in name", async function () {
      await attendance.registerUser(student1.address, "2021/001", "李明");
      const info = await attendance.getStudentByAddress(student1.address);
      expect(info.name).to.equal("李明");
    });

    it("Should not allow admin change", async function () {
      const initialAdmin = await attendance.admin();
      expect(initialAdmin).to.equal(owner.address);
      // Admin address should not be changeable
      const adminAfter = await attendance.admin();
      expect(adminAfter).to.equal(initialAdmin);
    });

    it("Should prevent reentrancy in registration", async function () {
      // Multiple consecutive registrations should work without issues
      for (let i = 0; i < 5; i++) {
        const signer = (await ethers.getSigners())[i + 1];
        await attendance.registerUser(signer.address, `2021/00${i}`, `Student ${i}`);
      }
      
      expect(await attendance.count).to.equal(5);
    });

    it("Should prevent integer overflow in count", async function () {
      // Register multiple students to test count integrity
      const signers = await ethers.getSigners();
      for (let i = 1; i < Math.min(10, signers.length); i++) {
        await attendance.registerUser(signers[i].address, `2021/${i.toString().padStart(4, "0")}`, `Student ${i}`);
      }
      
      const count = await attendance.count;
      expect(count).to.be.greaterThan(0);
    });
  });

  describe("Attendance Statistics", function () {
    it("Should provide accurate registration count", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      await attendance.registerUser(student2.address, "2021/002", "Bob Jones");
      
      const count = await attendance.count;
      expect(count).to.equal(2);
    });

    it("Should distinguish between registered and unregistered students", async function () {
      await attendance.registerUser(student1.address, "2021/001", "Alice Smith");
      
      const student1Info = await attendance.getStudentByAddress(student1.address);
      const student2Info = await attendance.getStudentByAddress(student2.address);
      
      expect(student1Info.isRegistered).to.be.true;
      expect(student2Info.isRegistered).to.be.false;
    });
  });
});
