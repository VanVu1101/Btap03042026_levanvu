let mongoose = require('mongoose')

let messageContentSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['file', 'text'],
        required: true
    },
    text: {
        type: String,
        required: true,
        default: ''
    }
}, {
    _id: false
})

let messageSchema = new mongoose.Schema({
    from: {
        type: mongoose.Types.ObjectId,
        ref: 'user',
        required: true
    },
    to: {
        type: mongoose.Types.ObjectId,
        ref: 'user',
        required: true
    },
    messageContent: {
        type: messageContentSchema,
        required: true
    }
}, {
    timestamps: true
})

module.exports = mongoose.model('message', messageSchema)