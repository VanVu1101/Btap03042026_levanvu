var express = require('express')
var router = express.Router()
let multer = require('multer')
let path = require('path')
let mongoose = require('mongoose')
let { checkLogin } = require('../utils/authHandler')
let messageModel = require('../schemas/messages')
let userModel = require('../schemas/users')

let storageSetting = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/')
    },
    filename: function (req, file, cb) {
        let ext = path.extname(file.originalname)
        let name = Date.now() + '-' + Math.round(Math.random() * 2000_000_000) + ext
        cb(null, name)
    }
})

let uploadFile = multer({
    storage: storageSetting,
    limits: {
        fileSize: 20 * 1024 * 1024
    }
})

router.get('/', checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let messages = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentUserId },
                        { to: currentUserId }
                    ]
                }
            },
            {
                $addFields: {
                    chatWith: {
                        $cond: [
                            { $eq: ['$from', currentUserId] },
                            '$to',
                            '$from'
                        ]
                    }
                }
            },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: '$chatWith',
                    lastMessage: { $first: '$$ROOT' }
                }
            },
            { $replaceRoot: { newRoot: '$lastMessage' } },
            { $sort: { createdAt: -1 } }
        ]);

        let messageIds = messages.map(function (item) {
            return item._id;
        });

        let getMessages = await messageModel.find({
            _id: {
                $in: messageIds
            }
        }).populate('from to', 'username fullName avatarUrl');

        let mapMessage = new Map();
        getMessages.forEach(function (item) {
            mapMessage.set(item._id.toString(), item);
        });

        let result = messages.map(function (item) {
            return mapMessage.get(item._id.toString());
        }).filter(Boolean);

        res.send(result);
    } catch (error) {
        res.status(400).send({ message: error.message });
    }
})

router.get('/:userID', checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let userID = req.params.userID;
        if (!mongoose.Types.ObjectId.isValid(userID)) {
            return res.status(404).send({ message: 'userID khong hop le' });
        }

        let messages = await messageModel.find({
            $or: [
                {
                    from: currentUserId,
                    to: userID
                },
                {
                    from: userID,
                    to: currentUserId
                }
            ]
        }).sort({ createdAt: 1 }).populate('from to', 'username fullName avatarUrl')

        res.send(messages)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

router.post('/', checkLogin, uploadFile.single('file'), async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let to = req.body.to;

        if (!to || !mongoose.Types.ObjectId.isValid(to)) {
            return res.status(404).send({ message: 'to khong hop le' });
        }
        if (to.toString() == currentUserId.toString()) {
            return res.status(400).send({ message: 'khong the gui tin nhan cho chinh minh' });
        }

        let getUser = await userModel.findOne({
            _id: to,
            isDeleted: false
        })
        if (!getUser) {
            return res.status(404).send({ message: 'khong ton tai user nhan' })
        }

        let messageContent = null;
        if (req.file) {
            messageContent = {
                type: 'file',
                text: req.file.path.replace(/\\/g, '/')
            }
        } else {
            let text = req.body.text;
            if (!text || text.trim() == '') {
                return res.status(400).send({ message: 'noi dung text khong duoc de trong' });
            }
            messageContent = {
                type: 'text',
                text: text
            }
        }

        let newMessage = new messageModel({
            from: currentUserId,
            to: to,
            messageContent: messageContent
        })

        await newMessage.save();
        await newMessage.populate('from to', 'username fullName avatarUrl')
        res.send(newMessage)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

module.exports = router