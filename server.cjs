const express = require("express");
const cors = require("cors");
const scan = require("./scan.cjs");

const app = express();
app.use(cors());

let isScanning = false;

app.get("/scan", async (req, res) => {
  if (isScanning) {
    return res.json([]);
  }

  isScanning = true;

  try {
    const results = await scan();
    res.json(results);
  } catch (e) {
    res.status(500).json([]);
  } finally {
    isScanning = false;
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log("Server running on port", PORT)
);
