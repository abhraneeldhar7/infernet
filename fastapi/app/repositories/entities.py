from app.entities import Card, Model, ModelPrice, SystemLog, UsageLog, User, UserProvider, Workspace, WorkspaceMember
from app.repositories.base import Repository

user_repository = Repository(User)
workspace_repository = Repository(Workspace)
workspace_member_repository = Repository(WorkspaceMember)
user_provider_repository = Repository(UserProvider)
model_repository = Repository(Model)
card_repository = Repository(Card)
model_price_repository = Repository(ModelPrice)
usage_log_repository = Repository(UsageLog)
system_log_repository = Repository(SystemLog)
