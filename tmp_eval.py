import pandas as pd
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.model_selection import train_test_split, GridSearchCV
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score

url = "https://raw.githubusercontent.com/krushnanirmalkar/DMW-project/refs/heads/main/social_media_vs_productivity.csv"
file = pd.read_csv(url)

num_cols = file.select_dtypes(include=['int64','float64']).columns
cat_cols = file.select_dtypes(include=['object']).columns

for col in num_cols:
    file[col] = file[col].fillna(file[col].mean())
for col in cat_cols:
    file[col] = file[col].fillna(file[col].mode()[0])

for col in file.select_dtypes(include='object').columns:
    le = LabelEncoder()
    file[col] = le.fit_transform(file[col])

y_class = pd.cut(file['perceived_productivity_score'], bins=3, labels=['Low','Medium','High'])
X = file.drop(['perceived_productivity_score','actual_productivity_score'], axis=1)

scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

X_train, X_test, y_train, y_test = train_test_split(X_scaled, y_class, test_size=0.2, random_state=42)

lr = LogisticRegression(max_iter=1000)
lr.fit(X_train, y_train)
y_pred_lr = lr.predict(X_test)

# Dashboard/API model currently uses Logistic Regression
print(f"Logistic Regression Accuracy: {accuracy_score(y_test, y_pred_lr):.4f}")

dt = DecisionTreeClassifier(random_state=42)
dt.fit(X_train, y_train)
y_pred_dt = dt.predict(X_test)
print(f"Decision Tree Accuracy: {accuracy_score(y_test, y_pred_dt):.4f}")

rf = RandomForestClassifier(random_state=42)
param_grid = {
    'n_estimators': [100, 200],
    'max_depth': [10, 20],
    'min_samples_leaf': [1, 5],
}
grid = GridSearchCV(rf, param_grid=param_grid, cv=3, n_jobs=-1, scoring='accuracy')
grid.fit(X_train, y_train)
best_rf = RandomForestClassifier(**grid.best_params_, random_state=42)
best_rf.fit(X_train, y_train)
y_pred_rf = best_rf.predict(X_test)
print(f"Random Forest (Tuned) Accuracy: {accuracy_score(y_test, y_pred_rf):.4f}")
print(f"Best RF Params: {grid.best_params_}")
