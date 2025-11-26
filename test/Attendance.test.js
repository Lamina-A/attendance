import { test } from "node:test";
import { expect } from "chai";
import hre from "hardhat";
const { ethers } = hre;

let attendance;
let owner;
let student1;
let student2;
let student3;

test.beforeEach(async () => {
  [owner, student1, student2, student3] = await ethers.getSigners();
  const AttendanceFactory = await ethers.getContractFactory("Attendance");
  attendance = await AttendanceFactory.deploy();
  await attendance.deployed();
});

test("Deployment: sets admin and active state", async (t) => {
  expect(await attendance.admin()).to.equal(owner.address);
  expect(await attendance.isSystemActive()).to.be.true;
});

test("Registration & Attendance flow", async (t) => {
  const matricNumber = "2021/123456";
  const name = "John Doe";

  await attendance.registerUser(student1.address, matricNumber, name);

  const studentInfo = await attendance.getStudentByAddress(student1.address);
  expect(studentInfo.matricNumber).to.equal(matricNumber);
  expect(studentInfo.name).to.equal(name);

  await attendance.connect(student1).markAttendance();
  const today = Math.floor(Date.now() / 86400000);
  const record = await attendance.attendanceRecords(student1.address, today);
  expect(record.isPresent).to.be.true;

  // Admin toggle
  await attendance.toggleSystem();
  expect(await attendance.isSystemActive()).to.be.false;
});
