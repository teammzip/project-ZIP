-- Read the latest messages or the range before a message ID within a conversation.
ALTER TABLE `ai_messages`
  ADD KEY `idx_ai_messages_conversation_id_id` (`conversation_id`, `id`);
