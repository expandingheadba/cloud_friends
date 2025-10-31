import { FhevmType } from "@fhevm/hardhat-plugin";
import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

task("task:address", "Prints the AgreementSignFHE address").setAction(
  async function (_taskArguments: TaskArguments, hre) {
    const { deployments } = hre;
    const deployed = await deployments.get("AgreementSignFHE");
    console.log("AgreementSignFHE address is " + deployed.address);
  }
);

task("task:create-agreement", "Create an agreement")
  .addParam("id", "Agreement id (bytes32 hex)")
  .addParam("partyb", "Party B address")
  .addParam("hash", "Content hash (bytes32 hex)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;
    const deployed = await deployments.get("AgreementSignFHE");
    const contract = await ethers.getContractAt(
      "AgreementSignFHE",
      deployed.address
    );
    const tx = await contract.createAgreement(
      taskArguments.id,
      taskArguments.partyb,
      taskArguments.hash
    );
    console.log(`Wait for tx:${tx.hash}...`);
    const rc = await tx.wait();
    console.log(`status=${rc?.status}`);
  });

task("task:sign-agreement", "Sign an agreement")
  .addParam("id", "Agreement id (bytes32 hex)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;
    const deployed = await deployments.get("AgreementSignFHE");
    const contract = await ethers.getContractAt(
      "AgreementSignFHE",
      deployed.address
    );
    const tx = await contract.signAgreement(taskArguments.id);
    console.log(`Wait for tx:${tx.hash}...`);
    const rc = await tx.wait();
    console.log(`status=${rc?.status}`);
  });

task("task:add-secret", "Add to secret counter with FHE encrypted input")
  .addParam("id", "Agreement id (bytes32 hex)")
  .addParam("value", "Value to add (uint32)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    const value = parseInt(taskArguments.value);
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`--value must be a non-negative integer`);
    }

    await fhevm.initializeCLIApi();

    const deployed = await deployments.get("AgreementSignFHE");
    const contract = await ethers.getContractAt(
      "AgreementSignFHE",
      deployed.address
    );

    const signers = await ethers.getSigners();

    const enc = await fhevm
      .createEncryptedInput(deployed.address, signers[0].address)
      .add32(value)
      .encrypt();

    const tx = await contract
      .connect(signers[0])
      .addToSecretCounter(taskArguments.id, enc.handles[0], enc.inputProof);
    console.log(`Wait for tx:${tx.hash}...`);
    const rc = await tx.wait();
    console.log(`status=${rc?.status}`);
  });

task("task:get-agreement", "Get agreement public fields")
  .addParam("id", "Agreement id (bytes32 hex)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;
    const deployed = await deployments.get("AgreementSignFHE");
    const contract = await ethers.getContractAt(
      "AgreementSignFHE",
      deployed.address
    );
    const ag = await contract.getAgreement(taskArguments.id);
    console.log(ag);
  });

task("task:decrypt-secret", "Decrypt secretCounter handle")
  .addParam("id", "Agreement id (bytes32 hex)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();
    const deployed = await deployments.get("AgreementSignFHE");
    const contract = await ethers.getContractAt(
      "AgreementSignFHE",
      deployed.address
    );
    const signers = await ethers.getSigners();
    const handle = await contract.getSecretCounter(taskArguments.id);
    if (handle === ethers.ZeroHash) {
      console.log(`encrypted: ${handle}`);
      console.log("clear: 0");
      return;
    }
    const clear = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      handle,
      deployed.address,
      signers[0]
    );
    console.log(`encrypted: ${handle}`);
    console.log(`clear: ${clear}`);
  });


