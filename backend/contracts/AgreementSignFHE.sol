// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {SepoliaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title AgreementSignFHE
/// @notice 单合约实现协议签署与FHE密文字段的最小示例。
/// 与 Zama 官方 FHEVM 使用方式保持一致：
///  - 前端/脚本通过 createEncryptedInput(...).add32(x).encrypt() 生成 (handle, inputProof)
///  - 合约用 FHE.fromExternal(handle, proof) 验证并还原为 euint32
///  - 合约用 FHE.add/FHE.sub 等算子进行密文运算
///  - 用 FHE.allowThis / FHE.allow 授权合约和调用者可解密 get 方法返回的句柄
contract AgreementSignFHE is SepoliaConfig {
    struct Agreement {
        address partyA;
        address partyB;
        bytes32 contentHash; // 协议文件的哈希（IPFS/Arweave等），链上存证
        uint64 createdAt;
        uint64 signedAtA;
        uint64 signedAtB;
        bool aSigned;
        bool bSigned;
        // 演示用密文字段：例如计数器/版本号等
        euint32 secretCounter;
    }

    // 协议ID => 协议数据
    mapping(bytes32 => Agreement) private _agreements;

    event AgreementCreated(bytes32 indexed agreementId, address indexed partyA, address indexed partyB, bytes32 contentHash);
    event AgreementSigned(bytes32 indexed agreementId, address indexed signer);
    event SecretCounterUpdated(bytes32 indexed agreementId);

    /// @notice 创建签署请求
    /// @param agreementId 客户端自定义ID（如 keccak256(contentHash, parties, salt)）
    /// @param partyB 对手方地址
    /// @param contentHash 协议内容哈希
    function createAgreement(bytes32 agreementId, address partyB, bytes32 contentHash) external {
        require(agreementId != bytes32(0), "invalid id");
        require(partyB != address(0), "invalid partyB");
        require(contentHash != bytes32(0), "invalid hash");
        Agreement storage ag = _agreements[agreementId];
        require(ag.partyA == address(0) && ag.partyB == address(0), "already exists");

        ag.partyA = msg.sender;
        ag.partyB = partyB;
        ag.contentHash = contentHash;
        ag.createdAt = uint64(block.timestamp);

        // 初始化 secretCounter 为未初始化句柄（ZeroHash）
        // 不赋值即保持 euint32 默认值（bytes32(0)）

        emit AgreementCreated(agreementId, ag.partyA, ag.partyB, ag.contentHash);
    }

    /// @notice 参与方签署协议
    function signAgreement(bytes32 agreementId) external {
        Agreement storage ag = _agreements[agreementId];
        require(ag.partyA != address(0), "not found");
        require(msg.sender == ag.partyA || msg.sender == ag.partyB, "not participant");

        if (msg.sender == ag.partyA) {
            require(!ag.aSigned, "already signed A");
            ag.aSigned = true;
            ag.signedAtA = uint64(block.timestamp);
        } else {
            require(!ag.bSigned, "already signed B");
            ag.bSigned = true;
            ag.signedAtB = uint64(block.timestamp);
        }

        emit AgreementSigned(agreementId, msg.sender);
    }

    /// @notice 写入/累加一个密文计数（示例：版本号/操作次数），与官方示例相同的 FHE 用法。
    /// @param agreementId 协议ID
    /// @param inputEuint32 前端加密输入句柄
    /// @param inputProof 前端加密输入证明
    function addToSecretCounter(
        bytes32 agreementId,
        externalEuint32 inputEuint32,
        bytes calldata inputProof
    ) external {
        Agreement storage ag = _agreements[agreementId];
        require(ag.partyA != address(0), "not found");
        require(msg.sender == ag.partyA || msg.sender == ag.partyB, "not participant");

        euint32 enc = FHE.fromExternal(inputEuint32, inputProof);

        ag.secretCounter = FHE.add(ag.secretCounter, enc);

        // 授权：合约自身与调用者
        FHE.allowThis(ag.secretCounter);
        FHE.allow(ag.secretCounter, msg.sender);

        emit SecretCounterUpdated(agreementId);
    }

    /// @notice 读取当前密文计数句柄（未初始化时返回 bytes32(0)）。
    function getSecretCounter(bytes32 agreementId) external view returns (euint32) {
        Agreement storage ag = _agreements[agreementId];
        require(ag.partyA != address(0), "not found");
        return ag.secretCounter;
    }

    /// @notice 查询合约元数据（公开字段）
    function getAgreement(bytes32 agreementId)
        external
        view
        returns (
            address partyA,
            address partyB,
            bytes32 contentHash,
            bool aSigned,
            bool bSigned,
            uint64 createdAt,
            uint64 signedAtA,
            uint64 signedAtB
        )
    {
        Agreement storage ag = _agreements[agreementId];
        require(ag.partyA != address(0), "not found");
        return (
            ag.partyA,
            ag.partyB,
            ag.contentHash,
            ag.aSigned,
            ag.bSigned,
            ag.createdAt,
            ag.signedAtA,
            ag.signedAtB
        );
    }
}


