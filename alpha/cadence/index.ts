import Express  from "express";
import bcrypt, { genSalt } from "bcryptjs";

const app = Express()

const PORT = 4000;

app.get("/", (req, res) => {
    return res.send({
        "If you are happy and you know it clap your hands" : "👏👏"
    })
})

app.get("/getCreds", async (req, res) => {
    const password = req.query.raw
    const salt = await genSalt(12);
    const hashed = await bcrypt.hash(password as string, salt)

    res.send({
        hashed: hashed,
        salt: salt
    })
})

app.get("/auth/callback", (req, res) => {
    console.log({
        method: req.method,
        originURL: req.originalUrl,
        code : req.query.code,
        state : req.query.state
    })
    return res.send({
        "Got you" : "Cheers 🥂"
    })
})

app.listen(PORT, () => {
    console.log("Listening on PORT: ", PORT)
})

