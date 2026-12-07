const mongoose=require('mongoose');


const placeSchema=new mongoose.Schema({
    owner:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User'
    },
    title:String,
    address:String,
    category:{
        type:String,
        enum:['fruits','vegetables','grains-flour','pulses','spices','dairy','seeds-nuts','other'],
        default:'other',
    },
    photos:[String],
    description:String,
    quantityAvailable:{type:Number, min:0},
    unit:{type:String, default:'kg'},
    perks:[String],
    extraInfo:String,
    checkIn :Number,
    checkOut:Number,
    maxGuests:Number,
    price:Number,
});

const PlaceModel=mongoose.model('Place',placeSchema);

module.exports=PlaceModel;