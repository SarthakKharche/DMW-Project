# DMW Project Dashboard

## Run the dashboard (model-backed)

1. Install Python dependencies:
   - `pip install -r requirements.txt`
2. Start the API server:
   - `python app.py`
3. Open `index.html` in your browser.
4. Keep the endpoint as `http://127.0.0.1:5000` in the dashboard.

## Notes

- The predictor is connected to your project dataset pipeline.
- If API is down, dashboard automatically uses fallback rule-based prediction.
- You can POST richer payloads to `/predict` with additional columns from the dataset header for higher fidelity.
