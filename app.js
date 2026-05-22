import { app } from 'nitron';

app.init({
  name: "Melhat TPN Calculator",
  packageId: "com.melhat.tpncalculator",
  version: "1.0.0",
  entry: "index.html",
  orientation: "portrait",
  statusBar: true,
  statusBarColor: "#004c99",
  permissions: ["INTERNET"],
  theme: {
    primaryColor: "#0066cc",
    accentColor: "#00a86b"
  }
});
